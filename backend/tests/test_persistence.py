"""Comprehensive mocked tests for Supabase persistence, storage, and report lifecycle."""

import asyncio
import json
import uuid
from datetime import datetime, timezone
from types import SimpleNamespace
from unittest.mock import MagicMock

from fastapi.testclient import TestClient

from app.api.routes.reports import get_optional_report_repository, get_report_repository
from app.core.config import Settings, get_settings
from app.main import app
from app.services.report_repository import (
    SupabaseReportRepository,
    generate_report_reference,
)
from app.services.storage import (
    SupabaseEvidenceStorageService,
    build_safe_storage_path,
    sanitize_filename,
)

VALID_PNG_BYTES = b"\x89PNG\r\n\x1a\n" + b"\x00" * 64


def _sample_analysis_dict() -> dict:
    return {
        "category": "roads",
        "incident_type": "pothole",
        "title": "Deep pothole on MG Road",
        "description": "Large pothole near Trinity Metro station.",
        "severity": "medium",
        "location": {
            "state": "Karnataka",
            "city": "Bengaluru",
            "locality": "MG Road",
        },
        "observations": ["Damaged asphalt"],
        "user_provided_facts": ["Reported near Trinity Metro station"],
        "visual_observations": ["Visible depression in road"],
        "missing_information": [],
        "suggested_department": {
            "name": "BBMP Road Maintenance",
            "reason": "Road surface issue",
            "confirmed": False,
        },
        "recommended_next_steps": ["Inspect site"],
        "image_consistency": {
            "status": "consistent",
            "explanation": "Matches description.",
        },
        "uncertainties": ["Timestamp not verified."],
        "processing_status": "awaiting_verification",
    }


def _sample_verification_dict(status: str = "evidence_sufficient") -> dict:
    return {
        "verification_status": status,
        "overall_result": "Evidence sufficient for human review (not proof of authenticity).",
        "checks_performed": ["incident_category_check", "location_state_city_check"],
        "passed_checks": ["incident_category_check", "location_state_city_check"],
        "failed_checks": [],
        "warnings": [],
        "missing_information": [],
        "inconsistencies": [],
        "duplicate_candidates": [],
        "human_review_required": True,
        "explanation": "All required fields present.",
    }


class _FakeQueryBuilder:
    """Minimal fluent PostgREST query mock supporting insert/select/update/delete."""

    def __init__(self, table_name: str, store: dict, fail_on_insert: set[str] | None = None) -> None:
        self._table = table_name
        self._store = store
        self._fail_on_insert = fail_on_insert or set()
        self._op = "select"
        self._payload = None
        self._filters: list[tuple[str, object]] = []
        self._limit: int | None = None
        self._range: tuple[int, int] | None = None

    def select(self, *args: object, **kwargs: object) -> "_FakeQueryBuilder":
        self._op = "select"
        return self

    def insert(self, payload: object) -> "_FakeQueryBuilder":
        self._op = "insert"
        self._payload = payload
        return self

    def update(self, payload: dict) -> "_FakeQueryBuilder":
        self._op = "update"
        self._payload = payload
        return self

    def delete(self) -> "_FakeQueryBuilder":
        self._op = "delete"
        return self

    def eq(self, col: str, val: object) -> "_FakeQueryBuilder":
        self._filters.append((col, val))
        return self

    def ilike(self, col: str, val: str) -> "_FakeQueryBuilder":
        return self

    def or_(self, expr: str) -> "_FakeQueryBuilder":
        return self

    def order(self, col: str, desc: bool = False) -> "_FakeQueryBuilder":
        return self

    def limit(self, n: int) -> "_FakeQueryBuilder":
        self._limit = n
        return self

    def range(self, start: int, end: int) -> "_FakeQueryBuilder":
        self._range = (start, end)
        return self

    def execute(self) -> SimpleNamespace:
        now = datetime.now(timezone.utc).isoformat()
        rows: list[dict] = self._store.setdefault(self._table, [])

        if self._op == "insert":
            if self._table in self._fail_on_insert:
                raise RuntimeError(f"Simulated DB failure on {self._table}")
            items = self._payload if isinstance(self._payload, list) else [self._payload]
            inserted = []
            for item in items:
                row = dict(item)
                row.setdefault("id", str(uuid.uuid4()))
                row.setdefault("created_at", now)
                row.setdefault("updated_at", now)
                rows.append(row)
                inserted.append(row)
            return SimpleNamespace(data=inserted, count=len(inserted))

        matched = [
            r for r in rows if all(r.get(col) == val for col, val in self._filters)
        ]

        if self._op == "update" and isinstance(self._payload, dict):
            for r in matched:
                r.update(self._payload)
                r["updated_at"] = now
            return SimpleNamespace(data=matched, count=len(matched))

        if self._op == "delete":
            remaining = [r for r in rows if r not in matched]
            self._store[self._table] = remaining
            return SimpleNamespace(data=matched, count=len(matched))

        total = len(matched)
        if self._range is not None:
            start, end = self._range
            matched = matched[start : end + 1]
        elif self._limit is not None:
            matched = matched[: self._limit]
        return SimpleNamespace(data=matched, count=total)


class _FakeSupabaseClient:
    """In-memory mock of Supabase client for deterministic Phase 04 tests."""

    def __init__(self, fail_on_insert: set[str] | None = None) -> None:
        self.store: dict[str, list[dict]] = {
            "reports": [],
            "evidence": [],
            "verification_results": [],
            "report_activity": [],
        }
        self._fail_on_insert = fail_on_insert or set()
        self.uploaded_files: dict[str, bytes] = {}
        self.deleted_paths: list[str] = []

        bucket_mock = MagicMock()
        bucket_mock.upload.side_effect = self._upload
        bucket_mock.remove.side_effect = self._remove
        bucket_mock.create_signed_url.side_effect = self._signed_url

        self.storage = MagicMock()
        self.storage.from_.return_value = bucket_mock

    def _upload(self, path: str, file: bytes, file_options: dict) -> dict:
        self.uploaded_files[path] = file
        return {"path": path}

    def _remove(self, paths: list[str]) -> list:
        for p in paths:
            self.uploaded_files.pop(p, None)
            self.deleted_paths.append(p)
        return []

    def _signed_url(self, path: str, expires_in: int) -> dict:
        return {"signedURL": f"https://example.supabase.co/storage/v1/object/sign/civic-evidence/{path}?token=short"}

    def table(self, name: str) -> _FakeQueryBuilder:
        return _FakeQueryBuilder(name, self.store, self._fail_on_insert)


def _repo_from_fake(fake: _FakeSupabaseClient) -> SupabaseReportRepository:
    storage = SupabaseEvidenceStorageService(
        client=fake, bucket_name="civic-evidence", signed_url_ttl_seconds=60
    )
    return SupabaseReportRepository(client=fake, storage_service=storage)


def test_reference_generation_and_path_sanitization() -> None:
    """Backend reference IDs and storage paths are unique and never trust client names."""
    ref1 = generate_report_reference(2026)
    ref2 = generate_report_reference(2026)
    assert ref1.startswith("CB-2026-")
    assert len(ref1) == 16
    assert ref1 != ref2

    assert sanitize_filename("../../etc/passwd") == "passwd"
    path = build_safe_storage_path("rep-123", "image/png")
    assert path.startswith("reports/rep-123/")
    assert path.endswith(".png")


def test_create_retrieve_and_sanitize_report_with_evidence() -> None:
    """POST /api/reports persists report, private evidence, verification, and activity."""
    fake = _FakeSupabaseClient()
    repo = _repo_from_fake(fake)

    app.dependency_overrides[get_report_repository] = lambda: repo
    try:
        client = TestClient(app)
        res = client.post(
            "/api/reports",
            data={
                "analysis_json": json.dumps(_sample_analysis_dict()),
                "verification_json": json.dumps(_sample_verification_dict()),
                "observed_at": "2026-12-08",
            },
            files={"image": ("../../evil name.png", VALID_PNG_BYTES, "image/png")},
        )
        assert res.status_code == 201
        created = res.json()
        assert created["report_reference"].startswith("CB-")
        assert created["status"] == "awaiting_human_review"
        assert len(created["evidence"]) == 1
        assert "storage_path" not in created["evidence"][0]
        assert created["latest_verification"]["verification_status"] == "evidence_sufficient"
        assert len(created["activity"]) == 2

        # Retrieve by ID and by Reference
        by_id = client.get(f"/api/reports/{created['id']}")
        assert by_id.status_code == 200
        assert by_id.json()["report_reference"] == created["report_reference"]

        by_ref = client.get(f"/api/reports/reference/{created['report_reference']}")
        assert by_ref.status_code == 200
        assert by_ref.json()["id"] == created["id"]

        # Retrieve short-lived signed evidence URL
        ev_res = client.get(f"/api/reports/{created['id']}/evidence")
        assert ev_res.status_code == 200
        assert "token=short" in ev_res.json()["signed_url"]
        assert ev_res.json()["expires_in_seconds"] == 60
    finally:
        app.dependency_overrides.clear()


def test_create_report_rejects_invalid_image() -> None:
    """POST /api/reports preserves Phase 02 magic-byte image validation."""
    fake = _FakeSupabaseClient()
    repo = _repo_from_fake(fake)
    app.dependency_overrides[get_report_repository] = lambda: repo
    try:
        client = TestClient(app)
        res = client.post(
            "/api/reports",
            data={
                "analysis_json": json.dumps(_sample_analysis_dict()),
                "verification_json": json.dumps(_sample_verification_dict()),
            },
            files={"image": ("fake.png", b"not-a-png", "image/png")},
        )
        assert res.status_code == 415
    finally:
        app.dependency_overrides.clear()


def test_partial_failure_triggers_storage_and_row_cleanup() -> None:
    """If verification_results insert fails after upload, storage object & report row are cleaned up."""
    fake = _FakeSupabaseClient(fail_on_insert={"verification_results"})
    repo = _repo_from_fake(fake)
    app.dependency_overrides[get_report_repository] = lambda: repo
    try:
        client = TestClient(app)
        res = client.post(
            "/api/reports",
            data={
                "analysis_json": json.dumps(_sample_analysis_dict()),
                "verification_json": json.dumps(_sample_verification_dict()),
            },
            files={"image": ("photo.png", VALID_PNG_BYTES, "image/png")},
        )
        assert res.status_code == 502
        assert fake.store["reports"] == []
        assert fake.uploaded_files == {}
        assert len(fake.deleted_paths) == 1
    finally:
        app.dependency_overrides.clear()


def test_list_reports_pagination_and_filters() -> None:
    """GET /api/reports returns paginated, filtered results."""
    fake = _FakeSupabaseClient()
    repo = _repo_from_fake(fake)
    app.dependency_overrides[get_report_repository] = lambda: repo
    try:
        client = TestClient(app)
        for _ in range(3):
            client.post(
                "/api/reports",
                data={
                    "analysis_json": json.dumps(_sample_analysis_dict()),
                    "verification_json": json.dumps(_sample_verification_dict()),
                },
            )

        res = client.get("/api/reports?page=1&page_size=2&category=roads")
        assert res.status_code == 200
        body = res.json()
        assert body["total"] == 3
        assert len(body["items"]) == 2
        assert body["total_pages"] == 2
    finally:
        app.dependency_overrides.clear()


def test_duplicate_detection_uses_stored_database_reports() -> None:
    """POST /api/reports/verify queries stored DB reports when repository is available."""
    fake = _FakeSupabaseClient()
    repo = _repo_from_fake(fake)

    # Seed one existing report in DB
    fake.store["reports"].append(
        {
            "id": str(uuid.uuid4()),
            "report_reference": "CB-2026-SEED0001",
            "category": "roads",
            "title": "Deep pothole on MG Road",
            "description": "Large pothole near Trinity Metro station.",
            "state": "Karnataka",
            "city": "Bengaluru",
            "locality": "MG Road",
            "observed_at": "2026-12-07",
            "status": "awaiting_human_review",
            "verification_status": "evidence_sufficient",
            "severity": "medium",
            "created_at": datetime.now(timezone.utc).isoformat(),
            "updated_at": datetime.now(timezone.utc).isoformat(),
        }
    )

    app.dependency_overrides[get_optional_report_repository] = lambda: repo
    try:
        client = TestClient(app)
        payload = {
            **_sample_analysis_dict(),
            "observed_at": "2026-12-08",
            "existing_candidates": [],
        }
        res = client.post("/api/reports/verify", json=payload)
        assert res.status_code == 200
        dups = res.json()["duplicate_candidates"]
        assert len(dups) == 1
        assert dups[0]["reference_code"] == "CB-2026-SEED0001"
    finally:
        app.dependency_overrides.clear()


def test_status_transition_restrictions() -> None:
    """PATCH /api/reports/{id}/status blocks unauthorized official statuses."""
    fake = _FakeSupabaseClient()
    repo = _repo_from_fake(fake)
    app.dependency_overrides[get_report_repository] = lambda: repo
    try:
        client = TestClient(app)
        created = client.post(
            "/api/reports",
            data={
                "analysis_json": json.dumps(_sample_analysis_dict()),
                "verification_json": json.dumps(
                    _sample_verification_dict(status="needs_information")
                ),
            },
        ).json()
        assert created["status"] == "needs_information"

        # Disallowed "resolved" or "officially_verified"
        bad = client.patch(
            f"/api/reports/{created['id']}/status",
            json={"status": "officially_verified"},
        )
        assert bad.status_code == 400

        # Allowed transition: needs_information -> awaiting_human_review
        ok = client.patch(
            f"/api/reports/{created['id']}/status",
            json={"status": "awaiting_human_review", "note": "Citizen updated details"},
        )
        assert ok.status_code == 200
        assert ok.json()["status"] == "awaiting_human_review"
        assert len(ok.json()["activity"]) == 3
    finally:
        app.dependency_overrides.clear()


def test_supabase_unconfigured_returns_503() -> None:
    """When Supabase credentials are not set, persistence endpoints fail safely with 503."""
    app.dependency_overrides[get_settings] = lambda: Settings(
        _env_file=None,
        SUPABASE_URL=None,
        SUPABASE_SERVICE_ROLE_KEY=None,
    )
    try:
        client = TestClient(app)
        res = client.get("/api/reports")
        assert res.status_code == 503
        assert res.json()["error"]["code"] == "DATABASE_UNAVAILABLE"
    finally:
        app.dependency_overrides.clear()


def test_storage_service_unit_signed_url() -> None:
    """SupabaseEvidenceStorageService generates signed URLs via mocked storage client."""
    fake = _FakeSupabaseClient()
    storage = SupabaseEvidenceStorageService(client=fake, bucket_name="civic-evidence")
    path = asyncio.run(
        storage.store_evidence("rep-1", "test.png", "image/png", VALID_PNG_BYTES)
    )
    url = asyncio.run(storage.get_evidence_url(path))
    assert path in fake.uploaded_files
    assert "civic-evidence" in url


def test_list_reports_handles_empty_range_416_gracefully() -> None:
    """PostgREST 416 / PGRST103 out-of-range page returns empty 200 OK instead of 502."""
    fake = _FakeSupabaseClient()
    repo = _repo_from_fake(fake)

    def raise_416(*args: object, **kwargs: object) -> object:
        raise RuntimeError("{'message': 'Requested range not satisfiable', 'code': 'PGRST103'}")

    fake.table = lambda name: SimpleNamespace(
        select=lambda *a, **kw: SimpleNamespace(
            order=lambda *a2, **kw2: SimpleNamespace(
                range=lambda *a3, **kw3: SimpleNamespace(execute=raise_416)
            )
        )
    )

    app.dependency_overrides[get_report_repository] = lambda: repo
    try:
        client = TestClient(app)
        res = client.get("/api/reports?page=2&page_size=10")
        assert res.status_code == 200
        body = res.json()
        assert body["items"] == []
        assert body["total"] == 0
    finally:
        app.dependency_overrides.clear()
