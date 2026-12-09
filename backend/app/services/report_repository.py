"""Supabase PostgreSQL repository for persisted civic reports (Phase 04)."""

import asyncio
import logging
import math
import secrets
import uuid
from datetime import date, datetime, timezone
from typing import Any, Dict, List, Optional, Tuple

from supabase import create_client

from app.core.config import Settings
from app.core.exceptions import AppError
from app.schemas.report import (
    ALLOWED_STATUS_TRANSITIONS,
    AnalysisCategory,
    CivicAnalysisResponse,
    DeterministicVerificationResponse,
    DeterministicVerificationStatus,
    DuplicateCandidateInput,
    PaginatedReportsResponse,
    PersistedReportDetail,
    PersistedReportSummary,
    PersistedVerificationRecord,
    ReportActivityItem,
    ReportLifecycleStatus,
    SafeEvidenceMetadata,
)
from app.services.storage import SupabaseEvidenceStorageService, sanitize_filename

logger = logging.getLogger("civicbridge.repository")


def get_supabase_client(settings: Settings) -> Any:
    """Create a server-side Supabase client or raise 503 if unconfigured."""
    url = (settings.supabase_url or "").strip()
    key = (settings.supabase_service_role_key or "").strip()
    if not url or not key:
        raise AppError(
            message="Database persistence is not configured. Configure SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY on the backend.",
            code="DATABASE_UNAVAILABLE",
            status_code=503,
        )
    return create_client(url, key)


def generate_report_reference(year: Optional[int] = None) -> str:
    """Generate a collision-resistant public reference such as CB-2026-4F9A1C2B."""
    ref_year = year or datetime.now(timezone.utc).year
    return f"CB-{ref_year}-{secrets.token_hex(4).upper()}"


def _determine_initial_status(
    verification: DeterministicVerificationResponse,
) -> ReportLifecycleStatus:
    if verification.verification_status == DeterministicVerificationStatus.EVIDENCE_SUFFICIENT:
        return ReportLifecycleStatus.AWAITING_HUMAN_REVIEW
    if verification.verification_status == DeterministicVerificationStatus.NEEDS_INFORMATION:
        return ReportLifecycleStatus.NEEDS_INFORMATION
    return ReportLifecycleStatus.DRAFT


class SupabaseReportRepository:
    """Data access layer mediating all Supabase PostgreSQL and Storage calls."""

    def __init__(
        self,
        client: Any,
        storage_service: SupabaseEvidenceStorageService,
    ) -> None:
        self._client = client
        self._storage = storage_service

    async def list_duplicate_candidates(
        self, limit: int = 50
    ) -> List[DuplicateCandidateInput]:
        """Fetch recent stored reports for server-side conservative duplicate checks."""
        try:
            res = await asyncio.to_thread(
                lambda: self._client.table("reports")
                .select(
                    "report_reference, category, title, description, state, city, locality, observed_at"
                )
                .order("created_at", desc=True)
                .limit(limit)
                .execute()
            )
            rows = res.data or []
            candidates: List[DuplicateCandidateInput] = []
            for row in rows:
                obs_raw = row.get("observed_at")
                obs_date = date.fromisoformat(obs_raw) if isinstance(obs_raw, str) else obs_raw
                candidates.append(
                    DuplicateCandidateInput(
                        reference_code=row["report_reference"],
                        category=AnalysisCategory(row["category"]),
                        title=row["title"],
                        description=row["description"],
                        state=row.get("state"),
                        city=row.get("city"),
                        locality=row.get("locality"),
                        observed_at=obs_date,
                    )
                )
            return candidates
        except Exception as exc:
            logger.warning("Failed to fetch duplicate candidates from Supabase")
            raise AppError(
                message="Unable to query existing reports for duplicate detection.",
                code="DATABASE_ERROR",
                status_code=502,
            ) from exc

    async def create_report(
        self,
        *,
        analysis: CivicAnalysisResponse,
        verification: DeterministicVerificationResponse,
        observed_at: Optional[date],
        image_bytes: Optional[bytes] = None,
        image_mime_type: Optional[str] = None,
        original_filename: Optional[str] = None,
    ) -> PersistedReportDetail:
        """Persist report, optional private evidence, verification history, and initial activity.

        Uses compensating storage and row cleanup if any step fails so partial
        uploads or half-written reports are not orphaned.
        """
        report_id = str(uuid.uuid4())
        initial_status = _determine_initial_status(verification)
        uploaded_storage_path: Optional[str] = None
        report_inserted = False

        if image_bytes is not None and image_mime_type is not None:
            uploaded_storage_path = await self._storage.store_evidence(
                report_id=report_id,
                filename=original_filename or "evidence",
                content_type=image_mime_type,
                data=image_bytes,
            )

        ai_extraction_payload: Dict[str, Any] = {
            "observations": analysis.observations,
            "user_provided_facts": analysis.user_provided_facts,
            "visual_observations": analysis.visual_observations,
            "suggested_department": analysis.suggested_department.model_dump(),
            "recommended_next_steps": analysis.recommended_next_steps,
            "image_consistency": analysis.image_consistency.model_dump(),
            "uncertainties": analysis.uncertainties,
        }

        try:
            # Collision-safe reference insertion (up to 3 attempts)
            report_row: Optional[Dict[str, Any]] = None
            for attempt in range(3):
                report_reference = generate_report_reference()
                insert_payload = {
                    "id": report_id,
                    "report_reference": report_reference,
                    "title": analysis.title,
                    "description": analysis.description,
                    "category": analysis.category.value,
                    "severity": analysis.severity.value,
                    "incident_type": analysis.incident_type,
                    "state": analysis.location.state,
                    "city": analysis.location.city,
                    "locality": analysis.location.locality,
                    "observed_at": observed_at.isoformat() if observed_at else None,
                    "status": initial_status.value,
                    "verification_status": verification.verification_status.value,
                    "ai_extraction": ai_extraction_payload,
                }
                try:
                    res = await asyncio.to_thread(
                        lambda p=insert_payload: self._client.table("reports")
                        .insert(p)
                        .execute()
                    )
                    if res.data:
                        report_row = res.data[0]
                        report_inserted = True
                        break
                except Exception as inner_exc:
                    if attempt == 2 or "duplicate" not in str(inner_exc).lower():
                        raise

            if report_row is None:
                raise AppError(
                    message="Failed to persist civic report.",
                    code="DATABASE_ERROR",
                    status_code=502,
                )

            evidence_items: List[SafeEvidenceMetadata] = []
            if uploaded_storage_path is not None and image_bytes is not None and image_mime_type is not None:
                safe_name = sanitize_filename(original_filename)
                ev_payload = {
                    "report_id": report_id,
                    "storage_path": uploaded_storage_path,
                    "original_filename": safe_name,
                    "mime_type": image_mime_type,
                    "file_size": len(image_bytes),
                    "evidence_metadata": {
                        "image_consistency": analysis.image_consistency.status.value,
                    },
                }
                ev_res = await asyncio.to_thread(
                    lambda: self._client.table("evidence").insert(ev_payload).execute()
                )
                if ev_res.data:
                    ev_row = ev_res.data[0]
                    evidence_items.append(
                        SafeEvidenceMetadata(
                            id=ev_row["id"],
                            original_filename=ev_row["original_filename"],
                            mime_type=ev_row["mime_type"],
                            file_size=ev_row["file_size"],
                            created_at=ev_row["created_at"],
                        )
                    )

            ver_payload = {
                "report_id": report_id,
                "verification_status": verification.verification_status.value,
                "overall_result": verification.overall_result,
                "explanation": verification.explanation,
                "checks_performed": verification.checks_performed,
                "passed_checks": verification.passed_checks,
                "failed_checks": verification.failed_checks,
                "missing_information": verification.missing_information,
                "inconsistencies": verification.inconsistencies,
                "warnings": verification.warnings,
                "duplicate_candidates": [
                    c.model_dump(mode="json") for c in verification.duplicate_candidates
                ],
                "human_review_required": verification.human_review_required,
            }
            ver_res = await asyncio.to_thread(
                lambda: self._client.table("verification_results")
                .insert(ver_payload)
                .execute()
            )
            latest_ver = (
                PersistedVerificationRecord.model_validate(ver_res.data[0])
                if ver_res.data
                else None
            )

            activities_payload = [
                {
                    "report_id": report_id,
                    "activity_type": "report_submitted",
                    "description": f"Citizen report submitted with reference {report_row['report_reference']}.",
                    "metadata": {"has_evidence": uploaded_storage_path is not None},
                },
                {
                    "report_id": report_id,
                    "activity_type": "verification_recorded",
                    "description": f"Deterministic verification recorded status: {verification.verification_status.value}.",
                    "metadata": {"human_review_required": verification.human_review_required},
                },
            ]
            act_res = await asyncio.to_thread(
                lambda: self._client.table("report_activity")
                .insert(activities_payload)
                .execute()
            )
            activity_items = [
                ReportActivityItem.model_validate(item)
                for item in (act_res.data or [])
            ]

            return PersistedReportDetail(
                id=report_row["id"],
                report_reference=report_row["report_reference"],
                title=report_row["title"],
                description=report_row["description"],
                category=AnalysisCategory(report_row["category"]),
                severity=report_row["severity"],
                incident_type=report_row.get("incident_type", "unspecified"),
                state=report_row.get("state"),
                city=report_row.get("city"),
                locality=report_row.get("locality"),
                observed_at=report_row.get("observed_at"),
                status=ReportLifecycleStatus(report_row["status"]),
                verification_status=DeterministicVerificationStatus(
                    report_row["verification_status"]
                ),
                created_at=report_row["created_at"],
                updated_at=report_row["updated_at"],
                ai_extraction=report_row.get("ai_extraction") or {},
                evidence=evidence_items,
                latest_verification=latest_ver,
                activity=activity_items,
            )

        except AppError:
            await self._compensate_failure(report_id, report_inserted, uploaded_storage_path)
            raise
        except Exception as exc:
            logger.warning("Database persistence failed; running compensating cleanup")
            await self._compensate_failure(report_id, report_inserted, uploaded_storage_path)
            raise AppError(
                message="Unable to persist civic report to the database.",
                code="DATABASE_ERROR",
                status_code=502,
            ) from exc

    async def _compensate_failure(
        self,
        report_id: str,
        report_inserted: bool,
        uploaded_storage_path: Optional[str],
    ) -> None:
        if report_inserted:
            try:
                await asyncio.to_thread(
                    lambda: self._client.table("reports")
                    .delete()
                    .eq("id", report_id)
                    .execute()
                )
            except Exception:
                logger.warning("Compensating report row deletion failed")
        if uploaded_storage_path is not None:
            await self._storage.delete_evidence(uploaded_storage_path)

    async def list_reports(
        self,
        *,
        page: int = 1,
        page_size: int = 10,
        search: Optional[str] = None,
        category: Optional[str] = None,
        state: Optional[str] = None,
        city: Optional[str] = None,
        status: Optional[str] = None,
        verification_status: Optional[str] = None,
    ) -> PaginatedReportsResponse:
        """List persisted reports with safe pagination and filtering."""
        offset = (page - 1) * page_size
        end = offset + page_size - 1

        try:
            def _run_query() -> Any:
                query = self._client.table("reports").select("*", count="exact")
                if category:
                    query = query.eq("category", category)
                if state:
                    query = query.eq("state", state)
                if city:
                    query = query.ilike("city", f"%{city}%")
                if status:
                    query = query.eq("status", status)
                if verification_status:
                    query = query.eq("verification_status", verification_status)
                if search:
                    term = search.strip()
                    if term:
                        query = query.or_(
                            f"report_reference.ilike.%{term}%,"
                            f"title.ilike.%{term}%,"
                            f"description.ilike.%{term}%,"
                            f"locality.ilike.%{term}%,"
                            f"city.ilike.%{term}%"
                        )
                return query.order("created_at", desc=True).range(offset, end).execute()

            res = await asyncio.to_thread(_run_query)
            rows = res.data or []
            total = res.count if res.count is not None else len(rows)
            total_pages = max(1, math.ceil(total / page_size)) if total > 0 else 1

            items = [
                PersistedReportSummary(
                    id=row["id"],
                    report_reference=row["report_reference"],
                    title=row["title"],
                    description=row["description"],
                    category=AnalysisCategory(row["category"]),
                    severity=row["severity"],
                    incident_type=row.get("incident_type", "unspecified"),
                    state=row.get("state"),
                    city=row.get("city"),
                    locality=row.get("locality"),
                    observed_at=row.get("observed_at"),
                    status=ReportLifecycleStatus(row["status"]),
                    verification_status=DeterministicVerificationStatus(
                        row["verification_status"]
                    ),
                    created_at=row["created_at"],
                    updated_at=row["updated_at"],
                )
                for row in rows
            ]

            return PaginatedReportsResponse(
                items=items,
                total=total,
                page=page,
                page_size=page_size,
                total_pages=total_pages,
            )
        except Exception as exc:
            err_text = str(exc)
            if "416" in err_text or "PGRST103" in err_text or "Requested Range Not Satisfiable" in err_text:
                return PaginatedReportsResponse(
                    items=[],
                    total=0,
                    page=page,
                    page_size=page_size,
                    total_pages=1,
                )
            logger.warning("Failed to list reports from Supabase")
            raise AppError(
                message="Unable to retrieve civic reports.",
                code="DATABASE_ERROR",
                status_code=502,
            ) from exc

    async def get_report_by_id(self, report_id: str) -> PersistedReportDetail:
        """Retrieve a single report by UUID with sanitized evidence and history."""
        return await self._get_report_by_column("id", report_id)

    async def get_report_by_reference(self, reference: str) -> PersistedReportDetail:
        """Retrieve a single report by its public CB-YYYY-XXXXXXXX reference."""
        return await self._get_report_by_column("report_reference", reference)

    async def _get_report_by_column(
        self, column: str, value: str
    ) -> PersistedReportDetail:
        try:
            rep_res = await asyncio.to_thread(
                lambda: self._client.table("reports")
                .select("*")
                .eq(column, value)
                .limit(1)
                .execute()
            )
            if not rep_res.data:
                raise AppError(
                    message="Civic report not found.",
                    code="REPORT_NOT_FOUND",
                    status_code=404,
                )
            row = rep_res.data[0]
            report_id = row["id"]

            ev_res = await asyncio.to_thread(
                lambda: self._client.table("evidence")
                .select("id, original_filename, mime_type, file_size, created_at")
                .eq("report_id", report_id)
                .order("created_at", desc=False)
                .execute()
            )
            evidence_items = [
                SafeEvidenceMetadata.model_validate(item)
                for item in (ev_res.data or [])
            ]

            ver_res = await asyncio.to_thread(
                lambda: self._client.table("verification_results")
                .select("*")
                .eq("report_id", report_id)
                .order("created_at", desc=True)
                .limit(1)
                .execute()
            )
            latest_ver = (
                PersistedVerificationRecord.model_validate(ver_res.data[0])
                if ver_res.data
                else None
            )

            act_res = await asyncio.to_thread(
                lambda: self._client.table("report_activity")
                .select("*")
                .eq("report_id", report_id)
                .order("created_at", desc=False)
                .execute()
            )
            activity_items = [
                ReportActivityItem.model_validate(item)
                for item in (act_res.data or [])
            ]

            return PersistedReportDetail(
                id=row["id"],
                report_reference=row["report_reference"],
                title=row["title"],
                description=row["description"],
                category=AnalysisCategory(row["category"]),
                severity=row["severity"],
                incident_type=row.get("incident_type", "unspecified"),
                state=row.get("state"),
                city=row.get("city"),
                locality=row.get("locality"),
                observed_at=row.get("observed_at"),
                status=ReportLifecycleStatus(row["status"]),
                verification_status=DeterministicVerificationStatus(
                    row["verification_status"]
                ),
                created_at=row["created_at"],
                updated_at=row["updated_at"],
                ai_extraction=row.get("ai_extraction") or {},
                evidence=evidence_items,
                latest_verification=latest_ver,
                activity=activity_items,
            )
        except AppError:
            raise
        except Exception as exc:
            logger.warning("Failed to retrieve report details from Supabase")
            raise AppError(
                message="Unable to retrieve civic report details.",
                code="DATABASE_ERROR",
                status_code=502,
            ) from exc

    async def get_evidence_for_report(
        self, report_id: str
    ) -> Tuple[str, str, str]:
        """Return internal (storage_path, mime_type, original_filename) for signed URL generation."""
        try:
            res = await asyncio.to_thread(
                lambda: self._client.table("evidence")
                .select("storage_path, mime_type, original_filename")
                .eq("report_id", report_id)
                .order("created_at", desc=True)
                .limit(1)
                .execute()
            )
            if not res.data:
                raise AppError(
                    message="No evidence photograph is attached to this report.",
                    code="EVIDENCE_NOT_FOUND",
                    status_code=404,
                )
            row = res.data[0]
            return (
                row["storage_path"],
                row["mime_type"],
                row["original_filename"],
            )
        except AppError:
            raise
        except Exception as exc:
            logger.warning("Failed to look up evidence record")
            raise AppError(
                message="Unable to look up evidence metadata.",
                code="DATABASE_ERROR",
                status_code=502,
            ) from exc

    async def update_status(
        self,
        report_id: str,
        requested_status: str,
        note: Optional[str] = None,
    ) -> PersistedReportDetail:
        """Enforce explicit status transition allowlist and record activity."""
        try:
            target_status = ReportLifecycleStatus(requested_status)
        except ValueError as exc:
            raise AppError(
                message=f"Status '{requested_status}' is not a permitted lifecycle status.",
                code="FORBIDDEN_STATUS_TRANSITION",
                status_code=400,
            ) from exc

        existing = await self.get_report_by_id(report_id)
        allowed_targets = ALLOWED_STATUS_TRANSITIONS.get(existing.status, set())
        if target_status not in allowed_targets:
            raise AppError(
                message=(
                    f"Transition from '{existing.status.value}' to "
                    f"'{target_status.value}' is not permitted."
                ),
                code="FORBIDDEN_STATUS_TRANSITION",
                status_code=403,
            )

        try:
            await asyncio.to_thread(
                lambda: self._client.table("reports")
                .update({"status": target_status.value})
                .eq("id", report_id)
                .execute()
            )
            await asyncio.to_thread(
                lambda: self._client.table("report_activity")
                .insert(
                    {
                        "report_id": report_id,
                        "activity_type": "status_updated",
                        "description": (
                            f"Report status changed from {existing.status.value} to {target_status.value}."
                        ),
                        "metadata": {"note": note} if note else {},
                    }
                )
                .execute()
            )
            return await self.get_report_by_id(report_id)
        except AppError:
            raise
        except Exception as exc:
            logger.warning("Failed to update report status")
            raise AppError(
                message="Unable to update report status.",
                code="DATABASE_ERROR",
                status_code=502,
            ) from exc
