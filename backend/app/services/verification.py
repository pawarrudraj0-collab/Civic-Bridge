"""Deterministic verification engine for CivicBridge (Phase 03).

Evaluates completeness, internal consistency, image relevance, and location
validity using ordinary Python logic. Never calls Gemini and never claims
that an incident is authentic or government-confirmed.
"""

import re
from abc import ABC, abstractmethod
from dataclasses import dataclass, field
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


_REQUIRED_CHECK_NAMES: tuple[str, ...] = (
    "incident_category_check",
    "description_completeness_check",
    "location_state_city_check",
    "location_locality_check",
    "observation_date_check",
)


@dataclass
class _VerificationContext:
    """Mutable accumulator for ordered deterministic verification findings."""

    checks_performed: List[str] = field(default_factory=list)
    passed_checks: List[str] = field(default_factory=list)
    failed_checks: List[str] = field(default_factory=list)
    warnings: List[str] = field(default_factory=list)
    missing_information: List[str] = field(default_factory=list)
    inconsistencies: List[str] = field(default_factory=list)

    def record_pass(self, check_name: str) -> None:
        self.checks_performed.append(check_name)
        self.passed_checks.append(check_name)

    def record_fail(self, check_name: str) -> None:
        self.checks_performed.append(check_name)
        self.failed_checks.append(check_name)

    def deduped_missing(self) -> List[str]:
        seen: Set[str] = set()
        result: List[str] = []
        for item in self.missing_information:
            key = item.lower()
            if key not in seen:
                seen.add(key)
                result.append(item)
        return result


class DeterministicVerificationEngine:
    """Rule-based verifier auditing Gemini extraction outputs."""

    def __init__(
        self,
        duplicate_detector: ConservativeDuplicateDetector | None = None,
    ) -> None:
        self._duplicate_detector = duplicate_detector or ConservativeDuplicateDetector()

    @staticmethod
    def _check_category_and_description(
        report: ReportVerificationRequest, ctx: _VerificationContext
    ) -> str:
        """Evaluate civic domain specificity and minimum description completeness."""
        if report.category == AnalysisCategory.OTHER:
            ctx.record_fail("incident_category_check")
            ctx.warnings.append(
                "Incident was categorized as 'other'; human triage is needed to assign a specific civic domain."
            )
            ctx.missing_information.append("Specific civic category")
        else:
            ctx.record_pass("incident_category_check")

        desc_clean = report.description.strip()
        if len(desc_clean) < 15:
            ctx.record_fail("description_completeness_check")
            ctx.missing_information.append(
                "Detailed incident description (at least 15 characters)"
            )
        else:
            ctx.record_pass("description_completeness_check")
        return desc_clean

    @staticmethod
    def _check_location_and_date(
        report: ReportVerificationRequest, ctx: _VerificationContext
    ) -> str:
        """Validate user-provided state, city, locality, and observation date."""
        state_val = (report.location.state or "").strip()
        city_val = (report.location.city or "").strip()
        locality_val = (report.location.locality or "").strip()

        if not state_val or not city_val:
            ctx.record_fail("location_state_city_check")
            if not state_val:
                ctx.missing_information.append("State or Union Territory")
            if not city_val:
                ctx.missing_information.append("City or town")
        else:
            ctx.record_pass("location_state_city_check")

        if not locality_val:
            ctx.record_fail("location_locality_check")
            ctx.missing_information.append("Exact locality, ward, or street")
        else:
            ctx.record_pass("location_locality_check")

        ai_flagged_missing_date = any(
            "date" in item.lower() for item in report.missing_information
        )
        if report.observed_at is None:
            ctx.record_fail("observation_date_check")
            ctx.missing_information.append("Observation date")
            if not ai_flagged_missing_date:
                ctx.warnings.append(
                    "Observation date was not provided in the verification request."
                )
        else:
            ctx.record_pass("observation_date_check")

        return city_val

    @staticmethod
    def _check_image_relevance(
        report: ReportVerificationRequest, ctx: _VerificationContext
    ) -> ImageConsistencyStatus:
        """Assess visual evidence relevance without asserting photo authenticity."""
        img_status = report.image_consistency.status
        has_visual = (
            bool(report.has_image)
            or img_status != ImageConsistencyStatus.NOT_APPLICABLE
            or len(report.visual_observations) > 0
        )

        if img_status == ImageConsistencyStatus.INCONSISTENT:
            ctx.record_fail("image_relevance_check")
            ctx.inconsistencies.append(
                f"Visual evidence conflicts with written description: {report.image_consistency.explanation}"
            )
        elif img_status == ImageConsistencyStatus.UNCLEAR:
            ctx.record_fail("image_relevance_check")
            ctx.warnings.append(
                f"Uploaded visual evidence is unclear: {report.image_consistency.explanation}"
            )
        elif not has_visual or img_status == ImageConsistencyStatus.NOT_APPLICABLE:
            ctx.record_pass("image_relevance_check")
            ctx.warnings.append(
                "No photographic evidence was attached; report relies solely on written description."
            )
        else:
            ctx.record_pass("image_relevance_check")
            ctx.warnings.append(
                "Visual evidence appears relevant to the description, but image authenticity and capture time are not verified."
            )
        return img_status

    @staticmethod
    def _check_information_consistency(
        report: ReportVerificationRequest,
        ctx: _VerificationContext,
        city_val: str,
        desc_clean: str,
        img_status: ImageConsistencyStatus,
    ) -> None:
        """Cross-check user-provided facts against stated city and image status."""
        facts_text = " ".join(report.user_provided_facts).lower()
        consistency_ok = True

        if city_val:
            city_lower = city_val.lower()
            for known_city in _MAJOR_INDIAN_CITIES:
                if (
                    known_city != city_lower
                    and re.search(rf"\b{re.escape(known_city)}\b", facts_text)
                    and not ({"bengaluru", "bangalore"} >= {city_lower, known_city})
                    and not ({"delhi", "new delhi"} >= {city_lower, known_city})
                ):
                    consistency_ok = False
                    ctx.inconsistencies.append(
                        f"User-provided facts mention '{known_city.title()}', which conflicts with stated city '{city_val}'."
                    )

        if not report.user_provided_facts and len(desc_clean) >= 15:
            ctx.warnings.append(
                "No explicit user-provided facts were separated during extraction; verify against original submission."
            )

        if not consistency_ok or img_status == ImageConsistencyStatus.INCONSISTENT:
            ctx.record_fail("information_consistency_check")
        else:
            ctx.record_pass("information_consistency_check")

    @staticmethod
    def _resolve_outcome(
        ctx: _VerificationContext,
        deduped_missing: List[str],
        desc_clean: str,
        img_status: ImageConsistencyStatus,
    ) -> tuple[DeterministicVerificationStatus, str, str]:
        """Compute final deterministic status, summary result, and explanation."""
        has_missing_required = any(
            chk in ctx.failed_checks for chk in _REQUIRED_CHECK_NAMES
        )

        if ctx.inconsistencies or (
            img_status == ImageConsistencyStatus.UNCLEAR and len(desc_clean) < 15
        ):
            return (
                DeterministicVerificationStatus.UNVERIFIED,
                "Unverified — conflicting or insufficient evidence.",
                "Deterministic checks detected internal inconsistencies or insufficient evidence. "
                "Human review is required before this report can proceed.",
            )
        if has_missing_required:
            return (
                DeterministicVerificationStatus.NEEDS_INFORMATION,
                "Needs additional information before human review.",
                "Required fields are missing ("
                + ", ".join(deduped_missing)
                + "). Collect the missing details and re-run verification.",
            )
        return (
            DeterministicVerificationStatus.EVIDENCE_SUFFICIENT,
            "Evidence sufficient for human review (not proof of authenticity).",
            "All required fields and internal consistency checks passed. "
            "This indicates completeness for human review, not independent confirmation of real-world truth.",
        )

    def verify(
        self, report: ReportVerificationRequest
    ) -> DeterministicVerificationResponse:
        """Run deterministic completeness, consistency, and duplicate checks."""
        ctx = _VerificationContext()

        desc_clean = self._check_category_and_description(report, ctx)
        city_val = self._check_location_and_date(report, ctx)
        img_status = self._check_image_relevance(report, ctx)
        self._check_information_consistency(
            report=report,
            ctx=ctx,
            city_val=city_val,
            desc_clean=desc_clean,
            img_status=img_status,
        )

        duplicate_candidates = self._duplicate_detector.find_candidates(
            report=report,
            existing_candidates=report.existing_candidates,
        )
        ctx.record_pass("duplicate_candidate_check")
        if duplicate_candidates:
            ctx.warnings.append(
                f"{len(duplicate_candidates)} potential duplicate candidate(s) found; human review required before merging or dismissing."
            )

        deduped_missing = ctx.deduped_missing()
        status, overall_result, explanation = self._resolve_outcome(
            ctx=ctx,
            deduped_missing=deduped_missing,
            desc_clean=desc_clean,
            img_status=img_status,
        )

        return DeterministicVerificationResponse(
            verification_status=status,
            overall_result=overall_result,
            checks_performed=ctx.checks_performed,
            passed_checks=ctx.passed_checks,
            failed_checks=ctx.failed_checks,
            warnings=ctx.warnings,
            missing_information=deduped_missing,
            inconsistencies=ctx.inconsistencies,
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
