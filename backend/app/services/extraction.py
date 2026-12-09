"""Civic incident extraction service interface and Gemini implementation."""

from abc import ABC, abstractmethod
from typing import Optional

from app.core.exceptions import AppError, NotImplementedFeatureError
from app.schemas.report import (
    CivicAnalysisInput,
    CivicAnalysisResponse,
    ExtractedIntelligence,
    ReportSubmissionRequest,
)
from app.services.gemini_service import GeminiService


class IncidentExtractionService(ABC):
    """Abstract interface for Phase 02 multimodal incident extraction."""

    @abstractmethod
    async def analyze(
        self,
        payload: CivicAnalysisInput,
        image_bytes: Optional[bytes] = None,
        image_mime_type: Optional[str] = None,
    ) -> CivicAnalysisResponse:
        """Analyze citizen text and/or photograph into structured civic intelligence."""


class GeminiExtractionService(IncidentExtractionService):
    """Production extraction service backed by Google Gemini."""

    def __init__(self, gemini_service: GeminiService) -> None:
        self._gemini = gemini_service

    async def analyze(
        self,
        payload: CivicAnalysisInput,
        image_bytes: Optional[bytes] = None,
        image_mime_type: Optional[str] = None,
    ) -> CivicAnalysisResponse:
        has_text = bool(payload.description and payload.description.strip())
        has_image = bool(image_bytes and image_mime_type)

        if not has_text and not has_image:
            raise AppError(
                message="Please provide an incident description, a photograph, or both.",
                code="INVALID_INPUT",
                status_code=400,
            )

        extraction = await self._gemini.analyze_incident(
            payload=payload,
            image_bytes=image_bytes,
            image_mime_type=image_mime_type,
        )
        return CivicAnalysisResponse(
            **extraction.model_dump(),
            processing_status="awaiting_verification",
        )


# Preserved Phase 01 interface for backward compatibility with existing tests
class ExtractionService(ABC):
    """Legacy abstract interface for extracting structured civic intelligence."""

    @abstractmethod
    async def extract_report_intelligence(
        self,
        report: ReportSubmissionRequest,
        evidence_bytes: Optional[bytes] = None,
        evidence_mime_type: Optional[str] = None,
    ) -> ExtractedIntelligence:
        """Extract structured civic data from text and optional photo evidence."""


class UnconfiguredExtractionService(ExtractionService):
    """Phase 01 placeholder that explicitly rejects unimplemented legacy calls."""

    async def extract_report_intelligence(
        self,
        report: ReportSubmissionRequest,
        evidence_bytes: Optional[bytes] = None,
        evidence_mime_type: Optional[str] = None,
    ) -> ExtractedIntelligence:
        raise NotImplementedFeatureError(
            feature="Legacy extraction adapter",
            target_phase="Phase 02",
        )
