"""Civic report analysis API routes (Phase 02)."""

from datetime import date
from typing import Optional

from fastapi import APIRouter, Depends, File, Form, UploadFile

from app.core.config import Settings, get_settings
from app.core.exceptions import AppError
from app.schemas.report import (
    CivicAnalysisInput,
    CivicAnalysisResponse,
    DeterministicVerificationResponse,
    ReportVerificationRequest,
)
from app.services.extraction import GeminiExtractionService, IncidentExtractionService
from app.services.gemini_service import GeminiService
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


def get_extraction_service(
    settings: Settings = Depends(get_settings),
) -> IncidentExtractionService:
    """Dependency provider for Gemini-backed incident extraction."""
    return GeminiExtractionService(GeminiService(settings=settings))


def get_verification_engine() -> DeterministicVerificationEngine:
    """Dependency provider for deterministic verification."""
    return DeterministicVerificationEngine()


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
    extraction_service: IncidentExtractionService = Depends(get_extraction_service),
) -> CivicAnalysisResponse:
    """Validate multipart submission and extract structured civic intelligence."""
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

    parsed_observed_at: Optional[date] = None
    if observed_at and observed_at.strip():
        try:
            parsed_observed_at = date.fromisoformat(observed_at.strip())
        except ValueError as exc:
            raise AppError(
                message="Observation date must be a valid ISO date (YYYY-MM-DD).",
                code="INVALID_INPUT",
                status_code=400,
            ) from exc

    image_bytes: Optional[bytes] = None
    detected_mime: Optional[str] = None

    has_upload = image is not None and bool(image.filename or image.content_type)
    if has_upload and image is not None:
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
        image_bytes = raw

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
    engine: DeterministicVerificationEngine = Depends(get_verification_engine),
) -> DeterministicVerificationResponse:
    """Evaluate extracted civic report data using deterministic Python rules."""
    return engine.verify(payload)
