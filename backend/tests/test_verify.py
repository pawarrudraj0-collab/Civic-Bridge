"""Comprehensive tests for deterministic verification and POST /api/reports/verify."""

from unittest.mock import MagicMock

import pytest
from fastapi.testclient import TestClient

from app.api.routes.reports import get_optional_report_repository, get_verification_engine
from app.main import app


@pytest.fixture(autouse=True)
def _isolate_from_live_supabase() -> None:
    """Ensure Phase 03 unit tests do not hit live Supabase when .env is configured."""
    app.dependency_overrides[get_optional_report_repository] = lambda: None
    yield
    app.dependency_overrides.clear()


def _base_verify_payload(**overrides: object) -> dict:
    payload: dict = {
        "category": "roads",
        "incident_type": "pothole",
        "title": "Deep pothole near Dadar TT Circle",
        "description": "Large pothole on the southbound carriageway near Dadar TT Circle.",
        "severity": "medium",
        "location": {
            "state": "Maharashtra",
            "city": "Mumbai",
            "locality": "Dadar East, Dr. Ambedkar Road",
        },
        "observations": ["Damaged asphalt surface"],
        "user_provided_facts": ["Reported in Mumbai near Dadar TT Circle"],
        "visual_observations": ["Visible depression in asphalt surface"],
        "missing_information": [],
        "suggested_department": {
            "name": "BMC Roads Department",
            "reason": "Road surface maintenance issue",
            "confirmed": False,
        },
        "recommended_next_steps": ["Inspect site"],
        "image_consistency": {
            "status": "consistent",
            "explanation": "Visible road damage aligns with description.",
        },
        "uncertainties": ["Image timestamp is not independently verified."],
        "processing_status": "awaiting_verification",
        "observed_at": "2026-12-08",
        "has_image": True,
        "existing_candidates": [],
    }
    payload.update(overrides)
    return payload


def test_complete_report_returns_evidence_sufficient() -> None:
    """Complete report with consistent evidence returns evidence_sufficient."""
    client = TestClient(app)
    response = client.post("/api/reports/verify", json=_base_verify_payload())
    assert response.status_code == 200
    body = response.json()
    assert body["verification_status"] == "evidence_sufficient"
    assert body["human_review_required"] is True
    assert "not proof of authenticity" in body["overall_result"].lower()
    assert body["failed_checks"] == []
    assert "incident_category_check" in body["passed_checks"]


def test_missing_category_other_returns_needs_information() -> None:
    """Category 'other' flags missing specific civic category."""
    client = TestClient(app)
    response = client.post(
        "/api/reports/verify",
        json=_base_verify_payload(category="other"),
    )
    assert response.status_code == 200
    body = response.json()
    assert body["verification_status"] == "needs_information"
    assert "incident_category_check" in body["failed_checks"]
    assert "Specific civic category" in body["missing_information"]


def test_missing_location_returns_needs_information() -> None:
    """Missing state, city, or locality returns needs_information."""
    client = TestClient(app)
    response = client.post(
        "/api/reports/verify",
        json=_base_verify_payload(
            location={"state": None, "city": "Mumbai", "locality": None}
        ),
    )
    assert response.status_code == 200
    body = response.json()
    assert body["verification_status"] == "needs_information"
    assert "location_state_city_check" in body["failed_checks"]
    assert "location_locality_check" in body["failed_checks"]
    assert "State or Union Territory" in body["missing_information"]
    assert "Exact locality, ward, or street" in body["missing_information"]


def test_missing_observation_date_returns_needs_information() -> None:
    """Missing observed_at flags observation date as missing."""
    client = TestClient(app)
    response = client.post(
        "/api/reports/verify",
        json=_base_verify_payload(observed_at=None),
    )
    assert response.status_code == 200
    body = response.json()
    assert body["verification_status"] == "needs_information"
    assert "observation_date_check" in body["failed_checks"]
    assert "Observation date" in body["missing_information"]


def test_short_description_returns_needs_information() -> None:
    """Brief description (< 15 chars) fails description_completeness_check."""
    client = TestClient(app)
    response = client.post(
        "/api/reports/verify",
        json=_base_verify_payload(description="Bad road"),
    )
    assert response.status_code == 200
    body = response.json()
    assert body["verification_status"] == "needs_information"
    assert "description_completeness_check" in body["failed_checks"]


def test_conflicting_city_in_facts_returns_unverified() -> None:
    """Contradiction between user_provided_facts and location.city returns unverified."""
    client = TestClient(app)
    response = client.post(
        "/api/reports/verify",
        json=_base_verify_payload(
            user_provided_facts=["Incident occurred in Chennai near Marina Beach"]
        ),
    )
    assert response.status_code == 200
    body = response.json()
    assert body["verification_status"] == "unverified"
    assert len(body["inconsistencies"]) >= 1
    assert "information_consistency_check" in body["failed_checks"]


def test_conflicting_image_returns_unverified() -> None:
    """Inconsistent image assessment returns unverified."""
    client = TestClient(app)
    response = client.post(
        "/api/reports/verify",
        json=_base_verify_payload(
            image_consistency={
                "status": "inconsistent",
                "explanation": "Photo shows an indoor room rather than a road pothole.",
            }
        ),
    )
    assert response.status_code == 200
    body = response.json()
    assert body["verification_status"] == "unverified"
    assert "image_relevance_check" in body["failed_checks"]


def test_insufficient_visual_evidence_with_brief_description_returns_unverified() -> None:
    """Unclear image combined with insufficient text description returns unverified."""
    client = TestClient(app)
    response = client.post(
        "/api/reports/verify",
        json=_base_verify_payload(
            description="Issue here",
            image_consistency={
                "status": "unclear",
                "explanation": "Image is too dark to discern any civic hazard.",
            },
        ),
    )
    assert response.status_code == 200
    body = response.json()
    assert body["verification_status"] == "unverified"
    assert "image_relevance_check" in body["failed_checks"]


def test_potential_duplicate_detected_conservatively() -> None:
    """Matching candidate is surfaced with requires_human_review=True."""
    client = TestClient(app)
    response = client.post(
        "/api/reports/verify",
        json=_base_verify_payload(
            existing_candidates=[
                {
                    "reference_code": "CB-2026-0901",
                    "category": "roads",
                    "title": "Deep pothole near Dadar TT Circle",
                    "description": "Large pothole on southbound carriageway near Dadar TT Circle.",
                    "state": "Maharashtra",
                    "city": "Mumbai",
                    "locality": "Dadar East",
                    "observed_at": "2026-12-07",
                }
            ]
        ),
    )
    assert response.status_code == 200
    body = response.json()
    assert len(body["duplicate_candidates"]) == 1
    match = body["duplicate_candidates"][0]
    assert match["reference_code"] == "CB-2026-0901"
    assert match["requires_human_review"] is True
    assert len(match["similarity_reasons"]) >= 2


def test_no_duplicate_candidates_when_city_or_category_differs() -> None:
    """Different city or category does not produce false duplicate matches."""
    client = TestClient(app)
    response = client.post(
        "/api/reports/verify",
        json=_base_verify_payload(
            existing_candidates=[
                {
                    "reference_code": "CB-2026-0902",
                    "category": "water",
                    "title": "Leaking water main in Pune",
                    "description": "Water main burst near Kothrud.",
                    "state": "Maharashtra",
                    "city": "Pune",
                    "locality": "Kothrud",
                    "observed_at": "2026-12-08",
                }
            ]
        ),
    )
    assert response.status_code == 200
    assert response.json()["duplicate_candidates"] == []


def test_malformed_request_and_invalid_schema_return_422() -> None:
    """Invalid JSON body or schema violation returns 422 VALIDATION_ERROR."""
    client = TestClient(app)
    response = client.post("/api/reports/verify", json={"category": "invalid_cat"})
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "VALIDATION_ERROR"


def test_unexpected_verification_error_returns_safe_500() -> None:
    """Unexpected exception in verification engine returns safe 500 without stack trace."""
    broken_engine = MagicMock()
    broken_engine.verify.side_effect = RuntimeError("internal boom")

    app.dependency_overrides[get_verification_engine] = lambda: broken_engine
    try:
        client = TestClient(app, raise_server_exceptions=False)
        response = client.post("/api/reports/verify", json=_base_verify_payload())
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 500
    body = response.json()
    assert body["error"]["code"] == "INTERNAL_SERVER_ERROR"
    assert "internal boom" not in str(body)
