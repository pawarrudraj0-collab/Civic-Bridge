"""Placeholder service interface for duplicate incident detection (Phase 03/04)."""

from abc import ABC, abstractmethod
from typing import List

from app.core.exceptions import NotImplementedFeatureError
from app.schemas.report import ReportSubmissionRequest


class DuplicateDetectionService(ABC):
    """Abstract interface for identifying potential duplicate civic reports."""

    @abstractmethod
    async def find_potential_duplicates(
        self,
        submission: ReportSubmissionRequest,
    ) -> List[str]:
        """Return reference codes of potentially overlapping existing reports."""


class UnconfiguredDuplicateDetectionService(DuplicateDetectionService):
    """Phase 01 placeholder that explicitly rejects unimplemented duplicate checks."""

    async def find_potential_duplicates(
        self,
        submission: ReportSubmissionRequest,
    ) -> List[str]:
        raise NotImplementedFeatureError(
            feature="Duplicate detection",
            target_phase="Phase 03/04",
        )
