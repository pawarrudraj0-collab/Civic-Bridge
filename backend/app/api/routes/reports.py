"""Civic report analysis, verification, and persistence API routes."""

import json
import uuid
from datetime import date
from typing import Optional

from fastapi import APIRouter, Depends, File, Form, Query, Request, UploadFile, status
from pydantic import ValidationError

from app.core.config import Settings, get_settings
from app.core.exceptions import AppError
from app.core.rate_limit import get_client_ip, rate_limiter
from app.schemas.report import (
    CivicAnalysisInput,
    CivicAnalysisResponse,
    DeterministicVerificationResponse,
    PaginatedReportsResponse,
    PersistedReportDetail,
    ReportStatusUpdateRequest,
    ReportVerificationRequest,
    SignedEvidenceUrlResponse,
)
from app.services.extraction import GeminiExtractionService, IncidentExtractionService
from app.services.gemini_service import GeminiService
from app.services.report_repository import (
    SupabaseReportRepository,
    get_supabase_client,
)
from app.services.storage import SupabaseEvidenceStorageService
from app.services.verification import DeterministicVerificationEngine

router = APIRouter(prefix="/reports", tags=["reports"])

MAX_IMAGE_BYTES = 5 * 1024 * 1024  # 5 MB
ALLOWED_DECLARED_MIME_TYPES = {
    "",
    "application/octet-stream",
    "image/jpeg",
    "image/jpg",
    "image/png",
    "image/webp",
}


def detect_image_mime_type(data: bytes) -> Optional[str]:
    """Inspect magic bytes to verify genuine JPEG, PNG, or WebP content."""
    if len(data) >= 3 and data[:3] == b"\xff\xd8\xff":
        return "image/jpeg"
    if len(data) >= 8 and data[:8] == b"\x89PNG\r\n\x1a\n":
        return "image/png"
    if len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "image/webp"
    return None


async def _validate_optional_upload(
    image: Optional[UploadFile],
) -> tuple[Optional[bytes], Optional[str], Optional[str]]:
    """Read and validate an optional uploaded image without writing temp files."""
    has_upload = image is not None and bool(image.filename or image.content_type)
    if not has_upload or image is None:
        return None, None, None

    declared_type = (image.content_type or "").lower().strip()
    if declared_type not in ALLOWED_DECLARED_MIME_TYPES:
        raise AppError(
            message="Unsupported media type. Only JPEG, PNG, and WebP images are accepted.",
            code="UNSUPPORTED_MEDIA_TYPE",
            status_code=415,
        )

    raw = await image.read(MAX_IMAGE_BYTES + 1)
    await image.close()

    if len(raw) == 0:
        raise AppError(
            message="Uploaded image file is empty.",
            code="INVALID_INPUT",
            status_code=400,
        )

    if len(raw) > MAX_IMAGE_BYTES:
        raise AppError(
            message="Uploaded image exceeds the 5 MB maximum size limit.",
            code="FILE_TOO_LARGE",
            status_code=413,
        )

    detected_mime = detect_image_mime_type(raw)
    if detected_mime is None:
        raise AppError(
            message="Invalid image content. Only genuine JPEG, PNG, and WebP files are accepted.",
            code="UNSUPPORTED_MEDIA_TYPE",
            status_code=415,
        )

    return raw, detected_mime, image.filename


def _parse_observed_at(observed_at: Optional[str]) -> Optional[date]:
    """Parse an optional ISO date string (YYYY-MM-DD) or raise INVALID_INPUT."""
    if not observed_at or not observed_at.strip():
        return None
    try:
        return date.fromisoformat(observed_at.strip())
    except ValueError as exc:
        raise AppError(
            message="Observation date must be a valid ISO date (YYYY-MM-DD).",
            code="INVALID_INPUT",
            status_code=400,
        ) from exc


def _validate_analyze_text_fields(
    description: Optional[str],
    state: Optional[str],
    city: Optional[str],
    locality: Optional[str],
) -> tuple[str, Optional[str], Optional[str], Optional[str]]:
    """Trim and length-check text fields for multimodal incident analysis."""
    desc_clean = description.strip() if description else ""
    state_clean = state.strip() if state else None
    city_clean = city.strip() if city else None
    locality_clean = locality.strip() if locality else None

    if len(desc_clean) > 4000:
        raise AppError(
            message="Incident description must not exceed 4000 characters.",
            code="INVALID_INPUT",
            status_code=400,
        )

    for field_name, val, max_len in (
        ("state", state_clean, 120),
        ("city", city_clean, 120),
        ("locality", locality_clean, 150),
    ):
        if val and len(val) > max_len:
            raise AppError(
                message=f"Field '{field_name}' exceeds maximum length of {max_len} characters.",
                code="INVALID_INPUT",
                status_code=400,
            )

    return desc_clean, state_clean, city_clean, locality_clean


def _parse_submission_payloads(
    analysis_json: str,
    verification_json: str,
) -> tuple[CivicAnalysisResponse, DeterministicVerificationResponse]:
    """Decode and validate JSON payloads submitted during report persistence."""
    try:
        analysis = CivicAnalysisResponse.model_validate(json.loads(analysis_json))
        verification = DeterministicVerificationResponse.model_validate(
            json.loads(verification_json)
        )
    except (json.JSONDecodeError, ValidationError) as exc:
        raise AppError(
            message="Invalid analysis or verification payload.",
            code="INVALID_INPUT",
            status_code=400,
        ) from exc
    return analysis, verification


def _validate_uuid(report_id: str) -> str:
    """Validate and normalize a UUID path parameter."""
    try:
        return str(uuid.UUID(report_id))
    except ValueError as exc:
        raise AppError(
            message="Invalid report identifier format.",
            code="INVALID_INPUT",
            status_code=400,
        ) from exc


def get_extraction_service(
    settings: Settings = Depends(get_settings),
) -> IncidentExtractionService:
    """Dependency provider for Gemini-backed incident extraction."""
    return GeminiExtractionService(GeminiService(settings=settings))


def get_verification_engine() -> DeterministicVerificationEngine:
    """Dependency provider for deterministic verification."""
    return DeterministicVerificationEngine()


def get_report_repository(
    settings: Settings = Depends(get_settings),
) -> SupabaseReportRepository:
    """Dependency provider for Supabase-backed report persistence."""
    client = get_supabase_client(settings)
    storage = SupabaseEvidenceStorageService(
        client=client,
        bucket_name=settings.supabase_storage_bucket,
        signed_url_ttl_seconds=settings.signed_url_ttl_seconds,
    )
    return SupabaseReportRepository(client=client, storage_service=storage)


def get_optional_report_repository(
    settings: Settings = Depends(get_settings),
) -> Optional[SupabaseReportRepository]:
    """Return repository when Supabase is configured, or None otherwise."""
    if not (settings.supabase_url and settings.supabase_service_role_key):
        return None
    return get_report_repository(settings)


def _enforce_rate_limit(scope: str, limit: int, request: Request, settings: Settings) -> None:
    if settings.rate_limit_enabled:
        rate_limiter.check(scope=scope, client_ip=get_client_ip(request), limit=limit)


def rate_limit_analyze(
    request: Request, settings: Settings = Depends(get_settings)
) -> None:
    """Apply per-IP rate limiting to Gemini extraction."""
    _enforce_rate_limit(
        "reports_analyze", settings.rate_limit_analyze_per_minute, request, settings
    )


def rate_limit_verify(
    request: Request, settings: Settings = Depends(get_settings)
) -> None:
    """Apply per-IP rate limiting to deterministic verification."""
    _enforce_rate_limit(
        "reports_verify", settings.rate_limit_verify_per_minute, request, settings
    )


def rate_limit_create(
    request: Request, settings: Settings = Depends(get_settings)
) -> None:
    """Apply per-IP rate limiting to report persistence."""
    _enforce_rate_limit(
        "reports_create", settings.rate_limit_create_per_minute, request, settings
    )


@router.post(
    "/analyze",
    response_model=CivicAnalysisResponse,
    summary="Analyze citizen incident text and/or photograph using Gemini",
)
async def analyze_report(
    description: Optional[str] = Form(default=None),
    state: Optional[str] = Form(default=None),
    city: Optional[str] = Form(default=None),
    locality: Optional[str] = Form(default=None),
    observed_at: Optional[str] = Form(default=None),
    image: Optional[UploadFile] = File(default=None),
    _: None = Depends(rate_limit_analyze),
    extraction_service: IncidentExtractionService = Depends(get_extraction_service),
) -> CivicAnalysisResponse:
    """Validate multipart submission and extract structured civic intelligence."""
    desc_clean, state_clean, city_clean, locality_clean = _validate_analyze_text_fields(
        description=description,
        state=state,
        city=city,
        locality=locality,
    )
    parsed_observed_at = _parse_observed_at(observed_at)
    image_bytes, detected_mime, _ = await _validate_optional_upload(image)

    if not desc_clean and image_bytes is None:
        raise AppError(
            message="Please provide an incident description, an image, or both.",
            code="INVALID_INPUT",
            status_code=400,
        )

    if desc_clean and image_bytes is None and len(desc_clean) < 10:
        raise AppError(
            message="Text-only submissions must be at least 10 characters long.",
            code="INVALID_INPUT",
            status_code=400,
        )

    payload = CivicAnalysisInput(
        description=desc_clean or None,
        state=state_clean,
        city=city_clean,
        locality=locality_clean,
        observed_at=parsed_observed_at,
    )

    return await extraction_service.analyze(
        payload=payload,
        image_bytes=image_bytes,
        image_mime_type=detected_mime,
    )


@router.post(
    "/verify",
    response_model=DeterministicVerificationResponse,
    summary="Run deterministic completeness and consistency verification",
)
async def verify_report(
    payload: ReportVerificationRequest,
    _: None = Depends(rate_limit_verify),
    engine: DeterministicVerificationEngine = Depends(get_verification_engine),
    repository: Optional[SupabaseReportRepository] = Depends(
        get_optional_report_repository
    ),
) -> DeterministicVerificationResponse:
    """Evaluate extracted civic report data using deterministic Python rules.

    When Supabase is configured, duplicate candidates are fetched from the
    database rather than trusting client-supplied candidate lists.
    """
    if repository is not None:
        db_candidates = await repository.list_duplicate_candidates(limit=50)
        payload = payload.model_copy(update={"existing_candidates": db_candidates})

    return engine.verify(payload)


@router.post(
    "",
    response_model=PersistedReportDetail,
    status_code=status.HTTP_201_CREATED,
    summary="Persist an analyzed and verified civic report to Supabase",
)
async def create_report(
    analysis_json: str = Form(...),
    verification_json: str = Form(...),
    observed_at: Optional[str] = Form(default=None),
    image: Optional[UploadFile] = File(default=None),
    _: None = Depends(rate_limit_create),
    repository: SupabaseReportRepository = Depends(get_report_repository),
) -> PersistedReportDetail:
    """Persist report details, optional private evidence, verification history, and activity."""
    analysis, verification = _parse_submission_payloads(analysis_json, verification_json)
    parsed_observed_at = _parse_observed_at(observed_at)
    image_bytes, detected_mime, original_filename = await _validate_optional_upload(
        image
    )

    return await repository.create_report(
        analysis=analysis,
        verification=verification,
        observed_at=parsed_observed_at,
        image_bytes=image_bytes,
        image_mime_type=detected_mime,
        original_filename=original_filename,
    )


@router.get(
    "",
    response_model=PaginatedReportsResponse,
    summary="List persisted civic reports with pagination and filters",
)
async def list_reports(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=10, ge=1, le=50),
    search: Optional[str] = Query(default=None, max_length=120),
    category: Optional[str] = Query(default=None, max_length=64),
    state: Optional[str] = Query(default=None, max_length=120),
    city: Optional[str] = Query(default=None, max_length=120),
    status_filter: Optional[str] = Query(default=None, alias="status", max_length=64),
    verification_status: Optional[str] = Query(default=None, max_length=64),
    repository: SupabaseReportRepository = Depends(get_report_repository),
) -> PaginatedReportsResponse:
    """Retrieve paginated civic reports from Supabase."""
    return await repository.list_reports(
        page=page,
        page_size=page_size,
        search=search,
        category=category,
        state=state,
        city=city,
        status=status_filter,
        verification_status=verification_status,
    )


@router.get(
    "/reference/{reference}",
    response_model=PersistedReportDetail,
    summary="Retrieve a civic report by its public reference code",
)
async def get_report_by_reference(
    reference: str,
    repository: SupabaseReportRepository = Depends(get_report_repository),
) -> PersistedReportDetail:
    """Retrieve a sanitized civic report using its CB-YYYY-XXXXXXXX reference."""
    return await repository.get_report_by_reference(reference.strip().upper())


@router.get(
    "/{report_id}",
    response_model=PersistedReportDetail,
    summary="Retrieve full details for a persisted civic report",
)
async def get_report_detail(
    report_id: str,
    repository: SupabaseReportRepository = Depends(get_report_repository),
) -> PersistedReportDetail:
    """Return sanitized report details, latest verification, and activity history."""
    validated_id = _validate_uuid(report_id)
    return await repository.get_report_by_id(validated_id)


@router.get(
    "/{report_id}/evidence",
    response_model=SignedEvidenceUrlResponse,
    summary="Generate a short-lived signed URL for private evidence viewing",
)
async def get_report_evidence_url(
    report_id: str,
    settings: Settings = Depends(get_settings),
    repository: SupabaseReportRepository = Depends(get_report_repository),
) -> SignedEvidenceUrlResponse:
    """Issue a short-lived signed URL for private bucket evidence."""
    validated_id = _validate_uuid(report_id)
    storage_path, mime_type, original_filename = (
        await repository.get_evidence_for_report(validated_id)
    )
    signed_url = await repository._storage.get_evidence_url(storage_path)
    return SignedEvidenceUrlResponse(
        signed_url=signed_url,
        expires_in_seconds=settings.signed_url_ttl_seconds,
        mime_type=mime_type,
        original_filename=original_filename,
    )


@router.patch(
    "/{report_id}/status",
    response_model=PersistedReportDetail,
    summary="Update report lifecycle status using explicit safe transitions",
)
async def update_report_status(
    report_id: str,
    payload: ReportStatusUpdateRequest,
    repository: SupabaseReportRepository = Depends(get_report_repository),
) -> PersistedReportDetail:
    """Apply an explicitly permitted lifecycle status transition."""
    validated_id = _validate_uuid(report_id)
    return await repository.update_status(
        report_id=validated_id,
        requested_status=payload.status,
        note=payload.note,
    )
