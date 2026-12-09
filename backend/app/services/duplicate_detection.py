"""Conservative deterministic duplicate candidate detection (Phase 03)."""

import re
from abc import ABC, abstractmethod
from typing import Iterable, List, Set

from app.core.exceptions import NotImplementedFeatureError
from app.schemas.report import (
    DuplicateCandidateInput,
    DuplicateCandidateMatch,
    ReportSubmissionRequest,
    ReportVerificationRequest,
)

_STOP_WORDS: Set[str] = {
    "a",
    "an",
    "and",
    "are",
    "as",
    "at",
    "be",
    "by",
    "for",
    "from",
    "has",
    "in",
    "is",
    "it",
    "near",
    "of",
    "on",
    "or",
    "road",
    "street",
    "the",
    "to",
    "was",
    "with",
}


def _tokenize(text: str) -> Set[str]:
    tokens = set(re.findall(r"[a-z0-9]{3,}", text.lower()))
    return tokens - _STOP_WORDS


def _norm(value: str | None) -> str:
    return (value or "").strip().lower()


class ConservativeDuplicateDetector:
    """Deterministic, non-destructive duplicate candidate detector.

    Never automatically rejects a report or claims two reports concern the
    same real-world event without human review.
    """

    def find_candidates(
        self,
        report: ReportVerificationRequest,
        existing_candidates: Iterable[DuplicateCandidateInput],
    ) -> List[DuplicateCandidateMatch]:
        """Compare a report against supplied candidate records."""
        matches: List[DuplicateCandidateMatch] = []

        report_tokens = _tokenize(
            f"{report.title} {report.incident_type} {report.description}"
        )
        report_city = _norm(report.location.city)
        report_state = _norm(report.location.state)
        report_locality = _norm(report.location.locality)

        for candidate in existing_candidates:
            reasons: List[str] = []

            if candidate.category != report.category:
                continue

            reasons.append(f"Same incident category ({report.category.value})")

            cand_city = _norm(candidate.city)
            cand_state = _norm(candidate.state)
            if report_city and cand_city:
                if report_city != cand_city:
                    continue
                reasons.append(f"Same city ({candidate.city})")
            elif report_state and cand_state and report_state != cand_state:
                continue

            cand_locality = _norm(candidate.locality)
            locality_overlap = False
            if report_locality and cand_locality:
                if (
                    report_locality in cand_locality
                    or cand_locality in report_locality
                ):
                    locality_overlap = True
                    reasons.append("Overlapping locality description")

            cand_tokens = _tokenize(f"{candidate.title} {candidate.description}")
            union = report_tokens | cand_tokens
            jaccard = (
                len(report_tokens & cand_tokens) / len(union) if union else 0.0
            )
            if jaccard >= 0.30:
                reasons.append(
                    f"Shared descriptive terminology ({int(jaccard * 100)}% token overlap)"
                )

            date_close = False
            if report.observed_at and candidate.observed_at:
                day_diff = abs((report.observed_at - candidate.observed_at).days)
                if day_diff <= 7:
                    date_close = True
                    reasons.append(f"Observed within {day_diff} day(s)")

            if locality_overlap or jaccard >= 0.30 or (date_close and bool(report_city)):
                matches.append(
                    DuplicateCandidateMatch(
                        reference_code=candidate.reference_code,
                        title=candidate.title,
                        category=candidate.category,
                        city=candidate.city,
                        locality=candidate.locality,
                        observed_at=candidate.observed_at,
                        similarity_reasons=reasons,
                        requires_human_review=True,
                    )
                )

        return matches


# Preserved Phase 01 interface for backward compatibility
class DuplicateDetectionService(ABC):
    """Abstract interface for identifying potential duplicate civic reports."""

    @abstractmethod
    async def find_potential_duplicates(
        self,
        submission: ReportSubmissionRequest,
    ) -> List[str]:
        """Return reference codes of potentially overlapping existing reports."""


class UnconfiguredDuplicateDetectionService(DuplicateDetectionService):
    """Phase 01 placeholder that explicitly rejects unimplemented legacy calls."""

    async def find_potential_duplicates(
        self,
        submission: ReportSubmissionRequest,
    ) -> List[str]:
        raise NotImplementedFeatureError(
            feature="Duplicate detection",
            target_phase="Phase 03/04",
        )
