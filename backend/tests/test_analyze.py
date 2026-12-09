"""Comprehensive mocked tests for Gemini extraction and POST /api/reports/analyze."""

import asyncio
import json
from types import SimpleNamespace
from unittest.mock import MagicMock

import pytest
from fastapi.testclient import TestClient
from google.genai import errors as genai_errors

from app.api.routes.reports import get_extraction_service
from app.core.config import Settings
from app.core.exceptions import AppError
from app.main import app
from app.schemas.report import CivicAnalysisInput, CivicAnalysisResponse
from app.services.extraction import GeminiExtractionService
from app.services.gemini_service import GeminiService

VALID_JPEG_BYTES = b"\xff\xd8\xff\xe0" + b"\x00" * 64
VALID_PNG_BYTES = b"\x89PNG\r\n\x1a\n" + b"\x00" * 64
VALID_WEBP_BYTES = b"RIFF\x24\x00\x00\x00WEBP" + b"\x00" * 64


def _sample_ai_payload(
    *,
    state: str | None = "Maharashtra",
    city: str | None = "Mumbai",
    locality: str | None = None,
    consistency_status: str = "consistent",
) -> dict:
    return {
        "category": "roads",
        "incident_type": "pothole",
        "title": "Damaged road surface near railway station",
        "description": "Citizen reported road surface damage.",
        "severity": "medium",
        "location": {
            "state": state,
            "city": city,
            "locality": locality,
        },
        "observations": ["Uneven road surface reported"],
        "user_provided_facts": ["Reported near a railway station"],
        "visual_observations": (
            ["An uneven road surface is visible"]
            if consistency_status != "not_applicable"
            else []
        ),
        "missing_information": ["Exact locality", "Observation date"],
        "suggested_department": {
            "name": "Local road maintenance authority",
            "reason": "Road surface maintenance issue",
            "confirmed": False,
        },
        "recommended_next_steps": [
            "Confirm the exact locality",
            "Review the evidence",
        ],
        "image_consistency": {
            "status": consistency_status,
            "explanation": "Assessment based on available inputs.",
        },
        "uncertainties": [
            "The precise location cannot be established from the submission."
        ],
    }


def _make_mock_client(response_obj: object | None = None, side_effect: Exception | None = None) -> MagicMock:
    mock_client = MagicMock()
    if side_effect is not None:
        mock_client.models.generate_content.side_effect = side_effect
    else:
        mock_client.models.generate_content.return_value = response_obj
    return mock_client


def _settings(api_key: str | None = "test-only-placeholder") -> Settings:
    return Settings(
        GEMINI_API_KEY=api_key,
        GEMINI_MODEL="gemini-3-flash-preview",
        GEMINI_TIMEOUT_SECONDS=5.0,
    )


def test_text_only_analysis_succeeds() -> None:
    """POST /api/reports/analyze handles valid text-only submissions."""
    fake_json = json.dumps(_sample_ai_payload(consistency_status="not_applicable"))
    mock_client = _make_mock_client(SimpleNamespace(text=fake_json, parsed=None))
    service = GeminiExtractionService(GeminiService(_settings(), client=mock_client))

    app.dependency_overrides[get_extraction_service] = lambda: service
    try:
        client = TestClient(app)
        response = client.post(
            "/api/reports/analyze",
            data={
                "description": "Large pothole outside Dadar railway station causing traffic slowdown.",
                "state": "Maharashtra",
                "city": "Mumbai",
            },
        )
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 200
    body = response.json()
    validated = CivicAnalysisResponse.model_validate(body)
    assert validated.category.value == "roads"
    assert validated.processing_status == "awaiting_verification"
    assert validated.suggested_department.confirmed is False


def test_image_only_analysis_succeeds() -> None:
    """POST /api/reports/analyze accepts image-only submissions with valid PNG bytes."""
    fake_json = json.dumps(
        _sample_ai_payload(state=None, city=None, locality=None, consistency_status="unclear")
    )
    mock_client = _make_mock_client(SimpleNamespace(text=fake_json, parsed=None))
    service = GeminiExtractionService(GeminiService(_settings(), client=mock_client))

    app.dependency_overrides[get_extraction_service] = lambda: service
    try:
        client = TestClient(app)
        response = client.post(
            "/api/reports/analyze",
            files={"image": ("evidence.png", VALID_PNG_BYTES, "image/png")},
        )
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 200
    assert response.json()["processing_status"] == "awaiting_verification"
    mock_client.models.generate_content.assert_called_once()


def test_combined_text_and_image_analysis_succeeds() -> None:
    """POST /api/reports/analyze sends both text and WebP image bytes to Gemini."""
    fake_json = json.dumps(_sample_ai_payload(locality="Indiranagar"))
    mock_client = _make_mock_client(SimpleNamespace(text=fake_json, parsed=None))
    service = GeminiExtractionService(GeminiService(_settings(), client=mock_client))

    app.dependency_overrides[get_extraction_service] = lambda: service
    try:
        client = TestClient(app)
        response = client.post(
            "/api/reports/analyze",
            data={
                "description": "Broken concrete slab near Metro Pillar 42 on 100 Feet Road.",
                "state": "Karnataka",
                "city": "Bengaluru",
                "locality": "Indiranagar",
                "observed_at": "2026-12-08",
            },
            files={"image": ("drain.webp", VALID_WEBP_BYTES, "image/webp")},
        )
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 200
    body = response.json()
    assert body["location"]["locality"] == "Indiranagar"
    call_kwargs = mock_client.models.generate_content.call_args.kwargs
    assert len(call_kwargs["contents"]) == 2


def test_empty_submission_rejected_with_400() -> None:
    """Empty multipart submission returns 400 INVALID_INPUT."""
    client = TestClient(app)
    response = client.post("/api/reports/analyze", data={})
    assert response.status_code == 400
    assert response.json()["error"]["code"] == "INVALID_INPUT"


def test_short_text_only_rejected_with_400() -> None:
    """Text-only submission shorter than 10 characters returns 400."""
    client = TestClient(app)
    response = client.post("/api/reports/analyze", data={"description": "Broken"})
    assert response.status_code == 400


def test_invalid_observed_at_rejected_with_400() -> None:
    """Malformed ISO date returns 400."""
    client = TestClient(app)
    response = client.post(
        "/api/reports/analyze",
        data={
            "description": "Overflowing drain near main market intersection.",
            "observed_at": "08-12-2026",
        },
    )
    assert response.status_code == 400


def test_invalid_image_content_rejected_with_415() -> None:
    """Spoofed .jpg extension containing non-image bytes is rejected via magic-byte check."""
    client = TestClient(app)
    response = client.post(
        "/api/reports/analyze",
        data={"description": "Broken streetlamp near park gate."},
        files={"image": ("fake.jpg", b"this is not a real jpeg", "image/jpeg")},
    )
    assert response.status_code == 415
    assert response.json()["error"]["code"] == "UNSUPPORTED_MEDIA_TYPE"


def test_unsupported_mime_type_rejected_with_415() -> None:
    """Unsupported MIME type such as image/gif returns 415."""
    client = TestClient(app)
    response = client.post(
        "/api/reports/analyze",
        data={"description": "Broken streetlamp near park gate."},
        files={"image": ("anim.gif", b"GIF89a" + b"\x00" * 20, "image/gif")},
    )
    assert response.status_code == 415


def test_oversized_image_rejected_with_413() -> None:
    """Images larger than 5 MB are rejected with HTTP 413."""
    oversized = VALID_JPEG_BYTES + b"\x00" * (5 * 1024 * 1024 + 10)
    client = TestClient(app)
    response = client.post(
        "/api/reports/analyze",
        data={"description": "Flooded underpass after morning rain."},
        files={"image": ("big.jpg", oversized, "image/jpeg")},
    )
    assert response.status_code == 413
    assert response.json()["error"]["code"] == "FILE_TOO_LARGE"


def test_malformed_gemini_response_returns_422() -> None:
    """Non-JSON or schema-invalid Gemini output maps to 422 INVALID_AI_RESPONSE."""
    mock_client = _make_mock_client(SimpleNamespace(text="{not valid json", parsed=None))
    service = GeminiExtractionService(GeminiService(_settings(), client=mock_client))

    app.dependency_overrides[get_extraction_service] = lambda: service
    try:
        client = TestClient(app)
        response = client.post(
            "/api/reports/analyze",
            data={"description": "Garbage pile blocking residential lane."},
        )
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "INVALID_AI_RESPONSE"


def test_gemini_quota_error_returns_429() -> None:
    """Gemini 429 RESOURCE_EXHAUSTED error maps cleanly to HTTP 429."""
    api_err = genai_errors.ClientError(
        429,
        {"error": {"code": 429, "message": "Quota exceeded", "status": "RESOURCE_EXHAUSTED"}},
    )
    mock_client = _make_mock_client(side_effect=api_err)
    service = GeminiExtractionService(GeminiService(_settings(), client=mock_client))

    app.dependency_overrides[get_extraction_service] = lambda: service
    try:
        client = TestClient(app)
        response = client.post(
            "/api/reports/analyze",
            data={"description": "Open manhole near bus stop on MG Road."},
        )
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 429
    assert response.json()["error"]["code"] == "AI_QUOTA_EXCEEDED"


def test_gemini_timeout_returns_503() -> None:
    """Timeout during Gemini call returns HTTP 503 AI_TIMEOUT."""

    def slow_generate(**_: object) -> object:
        import time

        time.sleep(0.25)
        return SimpleNamespace(text="{}", parsed=None)

    mock_client = MagicMock()
    mock_client.models.generate_content.side_effect = slow_generate
    short_timeout_settings = Settings(
        GEMINI_API_KEY="test-key",
        GEMINI_MODEL="gemini-3-flash-preview",
        GEMINI_TIMEOUT_SECONDS=0.05,
    )
    service = GeminiExtractionService(
        GeminiService(short_timeout_settings, client=mock_client)
    )

    with pytest.raises(AppError) as exc_info:
        asyncio.run(
            service.analyze(
                CivicAnalysisInput(description="Broken water pipe flooding street.")
            )
        )
    assert exc_info.value.status_code == 503
    assert exc_info.value.code == "AI_TIMEOUT"


def test_gemini_missing_api_key_returns_503() -> None:
    """Missing GEMINI_API_KEY fails safely with HTTP 503 AI_SERVICE_UNAVAILABLE."""
    service = GeminiExtractionService(GeminiService(_settings(api_key=None)))
    app.dependency_overrides[get_extraction_service] = lambda: service
    try:
        client = TestClient(app)
        response = client.post(
            "/api/reports/analyze",
            data={"description": "Broken streetlight near school gate."},
        )
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 503
    assert response.json()["error"]["code"] == "AI_SERVICE_UNAVAILABLE"


def test_gemini_upstream_server_error_returns_502() -> None:
    """Unexpected upstream Gemini 500 APIError maps to HTTP 502."""
    api_err = genai_errors.ServerError(
        500,
        {"error": {"code": 500, "message": "Internal backend failure", "status": "INTERNAL"}},
    )
    mock_client = _make_mock_client(side_effect=api_err)
    service = GeminiExtractionService(GeminiService(_settings(), client=mock_client))

    app.dependency_overrides[get_extraction_service] = lambda: service
    try:
        client = TestClient(app)
        response = client.post(
            "/api/reports/analyze",
            data={"description": "Damaged footpath tiles near metro exit."},
        )
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 502
    assert response.json()["error"]["code"] == "AI_UPSTREAM_ERROR"


def test_gemini_deadline_exceeded_504_returns_503_timeout() -> None:
    """Upstream Gemini 504 DEADLINE_EXCEEDED maps safely to 503 AI_TIMEOUT."""
    api_err = genai_errors.ServerError(
        504,
        {"error": {"code": 504, "message": "Deadline expired", "status": "DEADLINE_EXCEEDED"}},
    )
    mock_client = _make_mock_client(side_effect=api_err)
    service = GeminiExtractionService(GeminiService(_settings(), client=mock_client))

    app.dependency_overrides[get_extraction_service] = lambda: service
    try:
        client = TestClient(app)
        response = client.post(
            "/api/reports/analyze",
            data={"description": "Damaged footpath tiles near metro exit."},
        )
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 503
    assert response.json()["error"]["code"] == "AI_TIMEOUT"


def test_gemini_504_triggers_fallback_to_35_flash_lite() -> None:
    """Primary model 504 DEADLINE_EXCEEDED retries with gemini-3.5-flash-lite and succeeds."""
    api_err = genai_errors.ServerError(
        504,
        {"error": {"code": 504, "message": "Deadline expired", "status": "DEADLINE_EXCEEDED"}},
    )
    fake_json = json.dumps(_sample_ai_payload(consistency_status="not_applicable"))
    mock_client = MagicMock()
    mock_client.models.generate_content.side_effect = [
        api_err,
        SimpleNamespace(text=fake_json, parsed=None),
    ]
    service = GeminiExtractionService(
        GeminiService(_settings(), client=mock_client, retry_delay_seconds=0.0)
    )

    app.dependency_overrides[get_extraction_service] = lambda: service
    try:
        client = TestClient(app)
        response = client.post(
            "/api/reports/analyze",
            data={"description": "Damaged footpath tiles near metro exit."},
        )
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 200
    assert mock_client.models.generate_content.call_count == 2
    first_model = mock_client.models.generate_content.call_args_list[0].kwargs["model"]
    second_model = mock_client.models.generate_content.call_args_list[1].kwargs["model"]
    assert first_model == "gemini-3-flash-preview"
    assert second_model == "gemini-3.5-flash-lite"


def test_analyze_with_actual_webp_payload_and_location_succeeds() -> None:
    """Regression test: POST /api/reports/analyze handles ~150KB WebP + text + location."""
    realistic_webp = (
        b"RIFF\x24\x00\x00\x00WEBP"
        b"VP8L\x18\x00\x00\x00"
        b"\x2f\x00\x00\x00\x10\x07\x10\x11\x11\x88\x88\xfe\x07\x00"
        + b"\x00" * 150_000
    )
    fake_json = json.dumps(_sample_ai_payload(locality="Indiranagar"))
    mock_client = _make_mock_client(SimpleNamespace(text=fake_json, parsed=None))
    service = GeminiExtractionService(GeminiService(_settings(), client=mock_client))

    app.dependency_overrides[get_extraction_service] = lambda: service
    try:
        client = TestClient(app)
        response = client.post(
            "/api/reports/analyze",
            data={
                "description": "Overflowing stormwater drain on 12th Main Road Indiranagar.",
                "state": "Karnataka",
                "city": "Bengaluru",
                "locality": "Indiranagar",
                "observed_at": "2026-12-08",
            },
            files={"image": ("evidence.webp", realistic_webp, "image/webp")},
        )
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 200
    body = response.json()
    assert body["processing_status"] == "awaiting_verification"
    assert body["location"]["locality"] == "Indiranagar"
    assert response.headers.get("x-content-type-options") == "nosniff"
    call_kwargs = mock_client.models.generate_content.call_args.kwargs
    assert len(call_kwargs["contents"]) == 2
    assert call_kwargs["contents"][1].inline_data.mime_type == "image/webp"


def test_gemini_fallback_unexpected_error_returns_json_502() -> None:
    """If fallback invocation raises an unexpected exception, return structured 502 JSON."""
    api_504 = genai_errors.ServerError(
        504,
        {"error": {"code": 504, "message": "Deadline expired", "status": "DEADLINE_EXCEEDED"}},
    )
    mock_client = MagicMock()
    mock_client.models.generate_content.side_effect = [
        api_504,
        RuntimeError("unexpected fallback boom"),
    ]
    service = GeminiExtractionService(GeminiService(_settings(), client=mock_client))

    app.dependency_overrides[get_extraction_service] = lambda: service
    try:
        client = TestClient(app, raise_server_exceptions=False)
        response = client.post(
            "/api/reports/analyze",
            data={"description": "Broken drain cover near main road."},
        )
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 502
    assert response.json()["error"]["code"] == "AI_UPSTREAM_ERROR"
    assert "unexpected fallback boom" not in response.text


def test_gemini_invalid_argument_400_returns_structured_400() -> None:
    """Gemini 400 INVALID_ARGUMENT returns safe 400 JSON rather than 500/502."""
    api_400 = genai_errors.ClientError(
        400,
        {"error": {"code": 400, "message": "Unable to process input image", "status": "INVALID_ARGUMENT"}},
    )
    mock_client = _make_mock_client(side_effect=api_400)
    service = GeminiExtractionService(GeminiService(_settings(), client=mock_client))

    app.dependency_overrides[get_extraction_service] = lambda: service
    try:
        client = TestClient(app)
        response = client.post(
            "/api/reports/analyze",
            data={"description": "Broken drain cover near main road."},
        )
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 400
    assert response.json()["error"]["code"] == "INVALID_AI_INPUT"


def test_gemini_three_model_cascade_on_503_spikes() -> None:
    """When first two models return 503 UNAVAILABLE, cascade succeeds on gemini-3.1-flash-lite."""
    api_503 = genai_errors.ServerError(
        503,
        {"error": {"code": 503, "message": "Service unavailable", "status": "UNAVAILABLE"}},
    )
    fake_json = json.dumps(_sample_ai_payload(consistency_status="not_applicable"))
    mock_client = MagicMock()
    mock_client.models.generate_content.side_effect = [
        api_503,
        api_503,
        SimpleNamespace(text=fake_json, parsed=None),
    ]
    service = GeminiExtractionService(
        GeminiService(_settings(), client=mock_client, retry_delay_seconds=0.0)
    )

    app.dependency_overrides[get_extraction_service] = lambda: service
    try:
        client = TestClient(app)
        response = client.post(
            "/api/reports/analyze",
            data={"description": "Broken drain cover near main road."},
        )
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 200
    assert mock_client.models.generate_content.call_count == 3
    called_models = [
        c.kwargs["model"] for c in mock_client.models.generate_content.call_args_list
    ]
    assert called_models == [
        "gemini-3-flash-preview",
        "gemini-3.5-flash-lite",
        "gemini-3.1-flash-lite",
    ]
