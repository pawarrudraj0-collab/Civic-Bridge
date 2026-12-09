"""Health check endpoint."""

from datetime import datetime, timezone

from fastapi import APIRouter, Depends

from app.core.config import Settings, get_settings
from app.schemas.health import HealthResponse

router = APIRouter(tags=["health"])


@router.get("/health", response_model=HealthResponse, summary="Service health check")
async def get_health(settings: Settings = Depends(get_settings)) -> HealthResponse:
    """Return service status and current integration availability."""
    return HealthResponse(
        status="ok",
        service=settings.app_name,
        version=settings.app_version,
        environment=settings.app_env,
        timestamp=datetime.now(timezone.utc),
        integrations={
            "gemini_extraction": (
                "configured" if settings.gemini_api_key else "missing_api_key"
            ),
            "verification_engine": "planned_phase_03",
            "duplicate_detection": "planned_phase_03",
            "database_supabase": "planned_phase_04",
        },
    )
