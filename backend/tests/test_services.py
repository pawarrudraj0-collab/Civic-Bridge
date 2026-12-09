"""Tests verifying placeholder services explicitly report unimplemented status."""

import asyncio
from datetime import date

import pytest

from app.core.exceptions import NotImplementedFeatureError
from app.schemas.report import (
    CivicCategory,
    ExtractedIntelligence,
    LocationInfo,
    ReportSubmissionRequest,
)
from app.services.duplicate_detection import UnconfiguredDuplicateDetectionService
from app.services.extraction import UnconfiguredExtractionService
from app.services.storage import UnconfiguredEvidenceStorageService
from app.services.verification import UnconfiguredVerificationService


def _sample_submission() -> ReportSubmissionRequest:
    return ReportSubmissionRequest(
        description="Broken stormwater drain cover near Indiranagar 100 Feet Road junction.",
        location=LocationInfo(
            state="Karnataka",
            city="Bengaluru",
            locality="Indiranagar",
        ),
        observation_date=date(2026, 12, 8),
    )


def test_extraction_placeholder_raises_not_implemented() -> None:
    """Placeholder extraction service must not return fake Gemini results."""
    service = UnconfiguredExtractionService()
    with pytest.raises(NotImplementedFeatureError) as exc_info:
        asyncio.run(service.extract_report_intelligence(_sample_submission()))
    assert exc_info.value.status_code == 501


def test_verification_placeholder_raises_not_implemented() -> None:
    """Placeholder verification service must not return fake verification results."""
    service = UnconfiguredVerificationService()
    extracted = ExtractedIntelligence(
        summary="Open drain cover",
        category=CivicCategory.WATER_DRAINAGE,
        severity="high",
    )
    with pytest.raises(NotImplementedFeatureError) as exc_info:
        asyncio.run(service.verify_report(_sample_submission(), extracted, False))
    assert exc_info.value.status_code == 501


def test_duplicate_detection_placeholder_raises_not_implemented() -> None:
    """Placeholder duplicate detection service raises 501."""
    service = UnconfiguredDuplicateDetectionService()
    with pytest.raises(NotImplementedFeatureError) as exc_info:
        asyncio.run(service.find_potential_duplicates(_sample_submission()))
    assert exc_info.value.status_code == 501


def test_storage_placeholder_raises_not_implemented() -> None:
    """Placeholder evidence storage service raises 501."""
    service = UnconfiguredEvidenceStorageService()
    with pytest.raises(NotImplementedFeatureError) as exc_info:
        asyncio.run(
            service.store_evidence("rep-1", "photo.jpg", "image/jpeg", b"bytes")
        )
    assert exc_info.value.status_code == 501
