"""Health check response schema."""

from datetime import datetime
from typing import Dict, Literal

from pydantic import BaseModel


class HealthResponse(BaseModel):
    """Structured response returned by GET /api/health."""

    status: Literal["ok"]
    service: str
    version: str
    environment: str
    timestamp: datetime
    integrations: Dict[str, str]
