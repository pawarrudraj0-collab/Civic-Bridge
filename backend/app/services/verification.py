"""Deterministic verification engine for CivicBridge (Phase 03).

Evaluates completeness, internal consistency, image relevance, and location
validity using ordinary Python logic. Never calls Gemini and never claims
that an incident is authentic or government-confirmed.
"""

import re
from abc import ABC, abstractmethod
from typing import List, Set

from app.core.exceptions import NotImplementedFeatureError
from app.schemas.report import (
    AnalysisCategory,
    DeterministicVerificationResponse,
    DeterministicVerificationStatus,
    ExtractedIntelligence,
    ImageConsistencyStatus,
    ReportSubmissionRequest,
    ReportVerificationRequest,
    VerificationAssessment,
)
from app.services.duplicate_detection import ConservativeDuplicateDetector

_MAJOR_INDIAN_CITIES: Set[str] = {
    "bengaluru",
    "bangalore",
    "mumbai",
    "delhi",
    "new delhi",
    "chennai",
    "hyderabad",
    "pune",
    "kolkata",
    "ahmedabad",
    "jaipur",
    "lucknow",
    "surat",
    "kochi",
    "chandigarh",
}


class DeterministicVerificationEngine:
    """Rule-based verifier auditing Gemini extraction outputs."""

    def __init__(
        self,
        duplicate_detector: ConservativeDuplicateDetector | None = None,
    ) -> None:
        self._duplicate_detector = duplicate_detector or ConservativeDuplicateDetector()

    def verify(
        self, report: ReportVerificationRequest
    ) -> DeterministicVerificationResponse:
        """Run deterministic completeness, consistency, and duplicate checks."""
        checks_performed: List[str] = []
        passed_checks: List[str] = []
        failed_checks: List[str] = []
        warnings: List[str] = []
        missing_information: List[str] = []
        inconsistencies: List[str] = []

        # 1. Category check
        checks_performed.append("incident_category_check")
        if report.category == AnalysisCategory.OTHER:
            failed_checks.append("incident_category_check")
            warnings.append(
                "Incident was categorized as 'other'; human triage is needed to assign a specific civic domain."
            )
            missing_information.append("Specific civic category")
        else:
            passed_checks.append("incident_category_check")

        # 2. Description completeness check
        checks_performed.append("description_completeness_check")
        desc_clean = report.description.strip()
        if len(desc_clean) < 15:
            failed_checks.append("description_completeness_check")
            missing_information.append(
                "Detailed incident description (at least 15 characters)"
            )
        else:
            passed_checks.append("description_completeness_check")

        # 3. Location validation (State & City)
        checks_performed.append("location_state_city_check")
        state_val = (report.location.state or "").strip()
        city_val = (report.location.city or "").strip()
        locality_val = (report.location.locality or "").strip()

        if not state_val or not city_val:
            failed_checks.append("location_state_city_check")
            if not state_val:
                missing_information.append("State or Union Territory")
            if not city_val:
                missing_information.append("City or town")
        else:
            passed_checks.append("location_state_city_check")

        # 4. Locality check
        checks_performed.append("location_locality_check")
        if not locality_val:
            failed_checks.append("location_locality_check")
            missing_information.append("Exact locality, ward, or street")
        else:
            passed_checks.append("location_locality_check")

        # 5. Observation date check
        checks_performed.append("observation_date_check")
        ai_flagged_missing_date = any(
            "date" in item.lower() for item in report.missing_information
        )
        if report.observed_at is None:
            failed_checks.append("observation_date_check")
            missing_information.append("Observation date")
            if not ai_flagged_missing_date:
                warnings.append(
                    "Observation date was not provided in the verification request."
                )
        else:
            passed_checks.append("observation_date_check")

        # 6. Evidence availability & image relevance check
        checks_performed.append("image_relevance_check")
        img_status = report.image_consistency.status
        has_visual = (
            bool(report.has_image)
            or img_status != ImageConsistencyStatus.NOT_APPLICABLE
            or len(report.visual_observations) > 0
        )

        if img_status == ImageConsistencyStatus.INCONSISTENT:
            failed_checks.append("image_relevance_check")
            inconsistencies.append(
                f"Visual evidence conflicts with written description: {report.image_consistency.explanation}"
            )
        elif img_status == ImageConsistencyStatus.UNCLEAR:
            failed_checks.append("image_relevance_check")
            warnings.append(
                f"Uploaded visual evidence is unclear: {report.image_consistency.explanation}"
            )
        elif not has_visual or img_status == ImageConsistencyStatus.NOT_APPLICABLE:
            passed_checks.append("image_relevance_check")
            warnings.append(
                "No photographic evidence was attached; report relies solely on written description."
            )
        else:
            passed_checks.append("image_relevance_check")
            warnings.append(
                "Visual evidence appears relevant to the description, but image authenticity and capture time are not verified."
            )

        # 7. Information consistency check (user facts vs extracted location/description)
        checks_performed.append("information_consistency_check")
        facts_text = " ".join(report.user_provided_facts).lower()
        consistency_ok = True

        if city_val:
            city_lower = city_val.lower()
            for known_city in _MAJOR_INDIAN_CITIES:
                if (
                    known_city != city_lower
                    and re.search(rf"\b{re.escape(known_city)}\b", facts_text)
                    and not (
                        {"bengaluru", "bangalore"} >= {city_lower, known_city}
                    )
                    and not ({"delhi", "new delhi"} >= {city_lower, known_city})
                ):
                    consistency_ok = False
                    inconsistencies.append(
                        f"User-provided facts mention '{known_city.title()}', which conflicts with stated city '{city_val}'."
                    )

        if not report.user_provided_facts and len(desc_clean) >= 15:
            warnings.append(
                "No explicit user-provided facts were separated during extraction; verify against original submission."
            )

        if not consistency_ok or img_status == ImageConsistencyStatus.INCONSISTENT:
            failed_checks.append("information_consistency_check")
        else:
            passed_checks.append("information_consistency_check")

        # 8. Conservative duplicate candidate check
        checks_performed.append("duplicate_candidate_check")
        duplicate_candidates = self._duplicate_detector.find_candidates(
            report=report,
            existing_candidates=report.existing_candidates,
        )
        passed_checks.append("duplicate_candidate_check")
        if duplicate_candidates:
            warnings.append(
                f"{len(duplicate_candidates)} potential duplicate candidate(s) found; human review required before merging or dismissing."
            )

        # Deduplicate missing_information preserving order
        seen_missing: Set[str] = set()
        deduped_missing: List[str] = []
        for item in missing_information:
            key = item.lower()
            if key not in seen_missing:
                seen_missing.add(key)
                deduped_missing.append(item)

        # Determine final status
        has_missing_required = any(
            chk in failed_checks
            for chk in (
                "incident_category_check",
                "description_completeness_check",
                "location_state_city_check",
                "location_locality_check",
                "observation_date_check",
            )
        )

        if inconsistencies or (
            img_status == ImageConsistencyStatus.UNCLEAR and len(desc_clean) < 15
        ):
            status = DeterministicVerificationStatus.UNVERIFIED
            overall_result = "Unverified — conflicting or insufficient evidence."
            explanation = (
                "Deterministic checks detected internal inconsistencies or insufficient evidence. "
                "Human review is required before this report can proceed."
            )
        elif has_missing_required:
            status = DeterministicVerificationStatus.NEEDS_INFORMATION
            overall_result = "Needs additional information before human review."
            explanation = (
                "Required fields are missing ("
                + ", ".join(deduped_missing)
                + "). Collect the missing details and re-run verification."
            )
        else:
            status = DeterministicVerificationStatus.EVIDENCE_SUFFICIENT
            overall_result = "Evidence sufficient for human review (not proof of authenticity)."
            explanation = (
                "All required fields and internal consistency checks passed. "
                "This indicates completeness for human review, not independent confirmation of real-world truth."
            )

        return DeterministicVerificationResponse(
            verification_status=status,
            overall_result=overall_result,
            checks_performed=checks_performed,
            passed_checks=passed_checks,
            failed_checks=failed_checks,
            warnings=warnings,
            missing_information=deduped_missing,
            inconsistencies=inconsistencies,
            duplicate_candidates=duplicate_candidates,
            human_review_required=True,
            explanation=explanation,
        )


# Preserved Phase 01 interface for backward compatibility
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
    """Phase 01 placeholder that explicitly rejects unimplemented legacy calls."""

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
