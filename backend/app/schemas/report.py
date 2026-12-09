"""Domain schemas for civic reports, Gemini extraction, and verification."""

from datetime import date, datetime
from enum import Enum
from typing import Any, Dict, List, Literal, Optional, Set

from pydantic import BaseModel, Field


class CivicCategory(str, Enum):
    """Supported civic issue categories across Indian municipalities (Phase 01/03)."""

    ROADS_FOOTPATHS = "roads_footpaths"
    WATER_DRAINAGE = "water_drainage"
    SOLID_WASTE = "solid_waste"
    STREETLIGHTING_ELECTRICAL = "streetlighting_electrical"
    PUBLIC_TRANSIT_ENCROACHMENT = "public_transit_encroachment"
    CIVIC_INFRASTRUCTURE = "civic_infrastructure"


class VerificationStatus(str, Enum):
    """Deterministic verification outcomes (Phase 03)."""

    PENDING_REVIEW = "pending_review"
    VERIFIED = "verified"
    NEEDS_EVIDENCE = "needs_evidence"
    FLAGGED = "flagged"


class AnalysisCategory(str, Enum):
    """Supported incident categories for Gemini structured extraction."""

    ROADS = "roads"
    SANITATION = "sanitation"
    WATER = "water"
    ELECTRICITY = "electricity"
    PUBLIC_SAFETY = "public_safety"
    PUBLIC_INFRASTRUCTURE = "public_infrastructure"
    OTHER = "other"


class AnalysisSeverity(str, Enum):
    """Supported severity indicators for Gemini structured extraction."""

    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"
    UNKNOWN = "unknown"


class ImageConsistencyStatus(str, Enum):
    """Assessment of consistency between uploaded photograph and description."""

    CONSISTENT = "consistent"
    INCONSISTENT = "inconsistent"
    UNCLEAR = "unclear"
    NOT_APPLICABLE = "not_applicable"


class AnalysisLocation(BaseModel):
    """Location fields echoed from user input without fabrication."""

    state: Optional[str] = None
    city: Optional[str] = None
    locality: Optional[str] = None


class SuggestedDepartment(BaseModel):
    """Probable municipal department suggested by AI (always unconfirmed)."""

    name: str
    reason: str
    confirmed: bool = False


class ImageConsistency(BaseModel):
    """Comparison between written description and visual evidence."""

    status: ImageConsistencyStatus
    explanation: str


class CivicAnalysisInput(BaseModel):
    """Validated user inputs passed to the extraction engine."""

    description: Optional[str] = Field(default=None, max_length=4000)
    state: Optional[str] = Field(default=None, max_length=120)
    city: Optional[str] = Field(default=None, max_length=120)
    locality: Optional[str] = Field(default=None, max_length=150)
    observed_at: Optional[date] = None


class CivicAnalysisExtraction(BaseModel):
    """Structured JSON schema produced by Gemini multimodal extraction."""

    category: AnalysisCategory
    incident_type: str = Field(..., min_length=1, max_length=120)
    title: str = Field(..., min_length=1, max_length=200)
    description: str = Field(..., min_length=1, max_length=2000)
    severity: AnalysisSeverity
    location: AnalysisLocation
    observations: List[str] = Field(default_factory=list)
    user_provided_facts: List[str] = Field(default_factory=list)
    visual_observations: List[str] = Field(default_factory=list)
    missing_information: List[str] = Field(default_factory=list)
    suggested_department: SuggestedDepartment
    recommended_next_steps: List[str] = Field(default_factory=list)
    image_consistency: ImageConsistency
    uncertainties: List[str] = Field(default_factory=list)


class CivicAnalysisResponse(CivicAnalysisExtraction):
    """API response returned by POST /api/reports/analyze."""

    processing_status: Literal["awaiting_verification"] = "awaiting_verification"


class DeterministicVerificationStatus(str, Enum):
    """Deterministic verification outcomes (Phase 03)."""

    EVIDENCE_SUFFICIENT = "evidence_sufficient"
    NEEDS_INFORMATION = "needs_information"
    UNVERIFIED = "unverified"


class DuplicateCandidateInput(BaseModel):
    """Optional candidate report record supplied for conservative duplicate checking."""

    reference_code: str = Field(..., min_length=1, max_length=64)
    category: AnalysisCategory
    title: str = Field(..., min_length=1, max_length=200)
    description: str = Field(..., min_length=1, max_length=2000)
    state: Optional[str] = None
    city: Optional[str] = None
    locality: Optional[str] = None
    observed_at: Optional[date] = None


class DuplicateCandidateMatch(BaseModel):
    """Conservative duplicate candidate requiring human confirmation."""

    reference_code: str
    title: str
    category: AnalysisCategory
    city: Optional[str] = None
    locality: Optional[str] = None
    observed_at: Optional[date] = None
    similarity_reasons: List[str] = Field(default_factory=list)
    requires_human_review: bool = True


class ReportVerificationRequest(CivicAnalysisResponse):
    """Input payload for POST /api/reports/verify extending CivicAnalysisResponse."""

    observed_at: Optional[date] = None
    has_image: Optional[bool] = None
    existing_candidates: List[DuplicateCandidateInput] = Field(default_factory=list)


class DeterministicVerificationResponse(BaseModel):
    """Typed deterministic verification outcome returned by POST /api/reports/verify."""

    verification_status: DeterministicVerificationStatus
    overall_result: str
    checks_performed: List[str] = Field(default_factory=list)
    passed_checks: List[str] = Field(default_factory=list)
    failed_checks: List[str] = Field(default_factory=list)
    warnings: List[str] = Field(default_factory=list)
    missing_information: List[str] = Field(default_factory=list)
    inconsistencies: List[str] = Field(default_factory=list)
    duplicate_candidates: List[DuplicateCandidateMatch] = Field(default_factory=list)
    human_review_required: bool = True
    explanation: str


class ReportLifecycleStatus(str, Enum):
    """Permitted lifecycle statuses for persisted civic reports."""

    DRAFT = "draft"
    NEEDS_INFORMATION = "needs_information"
    AWAITING_HUMAN_REVIEW = "awaiting_human_review"
    IN_REVIEW = "in_review"
    ARCHIVED = "archived"


ALLOWED_STATUS_TRANSITIONS: Dict[ReportLifecycleStatus, Set[ReportLifecycleStatus]] = {
    ReportLifecycleStatus.DRAFT: {
        ReportLifecycleStatus.AWAITING_HUMAN_REVIEW,
        ReportLifecycleStatus.NEEDS_INFORMATION,
        ReportLifecycleStatus.ARCHIVED,
    },
    ReportLifecycleStatus.NEEDS_INFORMATION: {
        ReportLifecycleStatus.AWAITING_HUMAN_REVIEW,
        ReportLifecycleStatus.ARCHIVED,
    },
    ReportLifecycleStatus.AWAITING_HUMAN_REVIEW: {
        ReportLifecycleStatus.ARCHIVED,
    },
    ReportLifecycleStatus.IN_REVIEW: set(),
    ReportLifecycleStatus.ARCHIVED: set(),
}


class SafeEvidenceMetadata(BaseModel):
    """Sanitized evidence metadata exposed publicly (never includes storage_path)."""

    id: str
    original_filename: str
    mime_type: str
    file_size: int
    created_at: datetime


class PersistedVerificationRecord(BaseModel):
    """Persisted verification audit record."""

    id: str
    verification_status: DeterministicVerificationStatus
    overall_result: str
    explanation: str
    checks_performed: List[str] = Field(default_factory=list)
    passed_checks: List[str] = Field(default_factory=list)
    failed_checks: List[str] = Field(default_factory=list)
    missing_information: List[str] = Field(default_factory=list)
    inconsistencies: List[str] = Field(default_factory=list)
    warnings: List[str] = Field(default_factory=list)
    duplicate_candidates: List[DuplicateCandidateMatch] = Field(default_factory=list)
    human_review_required: bool = True
    created_at: datetime


class ReportActivityItem(BaseModel):
    """Persisted activity timeline item."""

    id: str
    activity_type: str
    description: str
    metadata: Dict[str, Any] = Field(default_factory=dict)
    created_at: datetime


class PersistedReportSummary(BaseModel):
    """Sanitized report summary for paginated dashboard listings."""

    id: str
    report_reference: str
    title: str
    description: str
    category: AnalysisCategory
    severity: AnalysisSeverity
    incident_type: str
    state: Optional[str] = None
    city: Optional[str] = None
    locality: Optional[str] = None
    observed_at: Optional[date] = None
    status: ReportLifecycleStatus
    verification_status: DeterministicVerificationStatus
    created_at: datetime
    updated_at: datetime


class PaginatedReportsResponse(BaseModel):
    """Paginated response returned by GET /api/reports."""

    items: List[PersistedReportSummary]
    total: int
    page: int
    page_size: int
    total_pages: int


class PersistedReportDetail(PersistedReportSummary):
    """Sanitized full report detail returned by GET /api/reports/{id}."""

    ai_extraction: Dict[str, Any] = Field(default_factory=dict)
    evidence: List[SafeEvidenceMetadata] = Field(default_factory=list)
    latest_verification: Optional[PersistedVerificationRecord] = None
    activity: List[ReportActivityItem] = Field(default_factory=list)


class SignedEvidenceUrlResponse(BaseModel):
    """Short-lived signed URL response for private evidence viewing."""

    signed_url: str
    expires_in_seconds: int
    mime_type: str
    original_filename: str


class ReportStatusUpdateRequest(BaseModel):
    """Input payload for PATCH /api/reports/{id}/status."""

    status: str = Field(..., min_length=1, max_length=64)
    note: Optional[str] = Field(default=None, max_length=500)


class LocationInfo(BaseModel):
    """Geographic context for a civic incident."""

    state: str = Field(..., min_length=2, max_length=100)
    city: str = Field(..., min_length=2, max_length=100)
    locality: str = Field(..., min_length=2, max_length=150)


class ReportSubmissionRequest(BaseModel):
    """Input payload for submitting an unstructured civic report."""

    description: str = Field(..., min_length=20, max_length=4000)
    location: LocationInfo
    observation_date: date
    evidence_filename: Optional[str] = None


class ExtractedIntelligence(BaseModel):
    """Legacy/summary structured output schema."""

    summary: str
    category: CivicCategory
    severity: str
    affected_asset: Optional[str] = None
    landmarks: List[str] = Field(default_factory=list)
    recommended_department: Optional[str] = None


class VerificationAssessment(BaseModel):
    """Deterministic completeness and consistency evaluation (Phase 03)."""

    status: VerificationStatus
    completeness_score: int = Field(..., ge=0, le=100)
    missing_fields: List[str] = Field(default_factory=list)
    consistency_notes: List[str] = Field(default_factory=list)
    recommended_next_steps: List[str] = Field(default_factory=list)


class ActivityEvent(BaseModel):
    """Audit timeline entry for a report."""

    timestamp: datetime
    actor: str
    action: str
    note: Optional[str] = None


class CivicReportDetail(BaseModel):
    """Complete civic report record."""

    id: str
    reference_code: str
    description: str
    location: LocationInfo
    observation_date: date
    submitted_at: datetime
    extracted: Optional[ExtractedIntelligence] = None
    verification: Optional[VerificationAssessment] = None
    timeline: List[ActivityEvent] = Field(default_factory=list)
