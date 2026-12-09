"""Tests for the CivicBridge health endpoint."""

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_health_endpoint_returns_ok() -> None:
    """GET /api/health returns 200 with structured service metadata."""
    response = client.get("/api/health")
    assert response.status_code == 200

    payload = response.json()
    assert payload["status"] == "ok"
    assert payload["service"] == "CivicBridge"
    assert payload["version"] == "0.4.0"
    assert "timestamp" in payload
    assert payload["integrations"]["gemini_extraction"] in {
        "configured",
        "missing_api_key",
    }
    assert payload["integrations"]["verification_engine"] == "enabled"
    assert payload["integrations"]["duplicate_detection"] == "enabled_conservative"
    assert payload["integrations"]["database_supabase"] in {
        "configured",
        "missing_credentials",
    }
