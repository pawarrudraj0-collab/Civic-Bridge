"""Security header and rate-limiting tests for CivicBridge."""

from unittest.mock import MagicMock

import pytest
from fastapi.testclient import TestClient

from app.api.routes.reports import get_report_repository
from app.core.config import Settings, get_settings
from app.core.rate_limit import rate_limiter
from app.main import app


@pytest.fixture(autouse=True)
def _reset_rate_limiter() -> None:
    rate_limiter.reset()
    yield
    rate_limiter.reset()


def test_security_headers_present_on_api_responses() -> None:
    """Every API response includes hardened security headers and CSP."""
    client = TestClient(app)
    res = client.get("/api/health")
    assert res.status_code == 200
    assert res.headers.get("x-content-type-options") == "nosniff"
    assert res.headers.get("x-frame-options") == "DENY"
    assert res.headers.get("referrer-policy") == "strict-origin-when-cross-origin"
    assert (
        res.headers.get("permissions-policy")
        == "camera=(), microphone=(self), geolocation=()"
    )
    csp = res.headers.get("content-security-policy", "")
    assert "default-src 'self'" in csp
    assert "https://*.supabase.co" in csp
    assert "blob:" in csp
    assert "frame-ancestors 'none'" in csp


def test_rate_limiting_enforced_on_analyze_verify_and_create() -> None:
    """Rate limiter returns 429 RATE_LIMIT_EXCEEDED when per-minute cap is exceeded."""
    app.dependency_overrides[get_settings] = lambda: Settings(
        _env_file=None,
        RATE_LIMIT_ENABLED=True,
        RATE_LIMIT_ANALYZE_PER_MINUTE=2,
        RATE_LIMIT_VERIFY_PER_MINUTE=2,
        RATE_LIMIT_CREATE_PER_MINUTE=2,
    )
    app.dependency_overrides[get_report_repository] = lambda: MagicMock()
    try:
        client = TestClient(app)

        # /api/reports/analyze: 2 requests consume bucket, 3rd returns 429
        assert client.post("/api/reports/analyze", data={}).status_code == 400
        assert client.post("/api/reports/analyze", data={}).status_code == 400
        r3 = client.post("/api/reports/analyze", data={})
        assert r3.status_code == 429
        assert r3.json()["error"]["code"] == "RATE_LIMIT_EXCEEDED"

        # /api/reports/verify: 2 requests consume bucket, 3rd returns 429
        assert client.post("/api/reports/verify", json={}).status_code == 422
        assert client.post("/api/reports/verify", json={}).status_code == 422
        v3 = client.post("/api/reports/verify", json={})
        assert v3.status_code == 429
        assert v3.json()["error"]["code"] == "RATE_LIMIT_EXCEEDED"

        # POST /api/reports: 2 requests consume bucket, 3rd returns 429
        assert client.post("/api/reports", data={"analysis_json": "{}", "verification_json": "{}"}).status_code == 400
        assert client.post("/api/reports", data={"analysis_json": "{}", "verification_json": "{}"}).status_code == 400
        c3 = client.post("/api/reports", data={"analysis_json": "{}", "verification_json": "{}"})
        assert c3.status_code == 429
        assert c3.json()["error"]["code"] == "RATE_LIMIT_EXCEEDED"
    finally:
        app.dependency_overrides.clear()


def test_health_and_gzip_compression_with_security_headers() -> None:
    """Health endpoint returns ok and GZipMiddleware compresses payloads >= 500 bytes."""
    client = TestClient(app)
    health_res = client.get("/api/health")
    assert health_res.status_code == 200
    assert health_res.json()["status"] == "ok"

    # /api/openapi.json is well above 500 bytes and exercises GZipMiddleware + SecurityHeadersMiddleware
    gzip_res = client.get("/api/openapi.json", headers={"Accept-Encoding": "gzip"})
    assert gzip_res.status_code == 200
    assert gzip_res.headers.get("content-encoding") == "gzip"
    assert gzip_res.headers.get("x-content-type-options") == "nosniff"
    assert gzip_res.headers.get("x-frame-options") == "DENY"
