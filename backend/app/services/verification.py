"""Placeholder service interface for deterministic verification (Phase 03)."""

from abc import ABC, abstractmethod

from app.core.exceptions import NotImplementedFeatureError
from app.schemas.report import (
    ExtractedIntelligence,
    ReportSubmissionRequest,
    VerificationAssessment,
)


class VerificationService(ABC):
    """Abstract interface for deterministic completeness and consistency checks."""

    @abstractmethod
    async def verify_report(
        self,
        submission: ReportSubmissionRequest,
        extracted: ExtractedIntelligence,
        has_photo_evidence: bool,
    ) -> VerificationAssessment:
        """Evaluate completeness and consistency of extracted civic data."""


class UnconfiguredVerificationService(VerificationService):
    """Phase 01 placeholder that explicitly rejects unimplemented verification calls."""

    async def verify_report(
        self,
        submission: ReportSubmissionRequest,
        extracted: ExtractedIntelligence,
        has_photo_evidence: bool,
    ) -> VerificationAssessment:
        raise NotImplementedFeatureError(
            feature="Deterministic verification engine",
            target_phase="Phase 03",
        )
