"""Application configuration loaded from environment variables."""

from functools import lru_cache
from pathlib import Path
from typing import List, Optional

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


_BACKEND_DIR = Path(__file__).resolve().parents[2]
_ROOT_DIR = _BACKEND_DIR.parent


class Settings(BaseSettings):
    """Centralized runtime settings for CivicBridge."""

    model_config = SettingsConfigDict(
        env_file=(str(_ROOT_DIR / ".env"), str(_BACKEND_DIR / ".env")),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = Field(default="CivicBridge", alias="APP_NAME")
    app_version: str = "0.4.0"
    app_env: str = Field(default="development", alias="APP_ENV")
    log_level: str = Field(default="INFO", alias="LOG_LEVEL")
    port: int = Field(default=8080, alias="PORT")

    cors_origins_raw: str = Field(
        default="http://localhost:5173,http://127.0.0.1:5173",
        alias="CORS_ORIGINS",
    )

    # Google Gemini API configuration (backend-only)
    gemini_api_key: Optional[str] = Field(default=None, alias="GEMINI_API_KEY")
    gemini_model: str = Field(default="gemini-3-flash-preview", alias="GEMINI_MODEL")
    gemini_timeout_seconds: float = Field(
        default=45.0, alias="GEMINI_TIMEOUT_SECONDS"
    )

    # Supabase configuration (backend-only)
    supabase_url: Optional[str] = Field(default=None, alias="SUPABASE_URL")
    supabase_service_role_key: Optional[str] = Field(
        default=None, alias="SUPABASE_SERVICE_ROLE_KEY"
    )
    supabase_storage_bucket: str = Field(
        default="civic-evidence", alias="SUPABASE_STORAGE_BUCKET"
    )
    signed_url_ttl_seconds: int = Field(
        default=60, alias="SIGNED_URL_TTL_SECONDS"
    )

    # Lightweight per-IP rate limits (requests per minute)
    rate_limit_enabled: bool = Field(default=True, alias="RATE_LIMIT_ENABLED")
    rate_limit_analyze_per_minute: int = Field(
        default=20, alias="RATE_LIMIT_ANALYZE_PER_MINUTE"
    )
    rate_limit_verify_per_minute: int = Field(
        default=40, alias="RATE_LIMIT_VERIFY_PER_MINUTE"
    )
    rate_limit_create_per_minute: int = Field(
        default=20, alias="RATE_LIMIT_CREATE_PER_MINUTE"
    )

    static_dir: Path = Field(
        default_factory=lambda: Path(__file__).resolve().parents[2] / "static"
    )

    @property
    def cors_origins(self) -> List[str]:
        """Return parsed list of allowed CORS origins."""
        return [
            origin.strip()
            for origin in self.cors_origins_raw.split(",")
            if origin.strip()
        ]


@lru_cache
def get_settings() -> Settings:
    """Return cached application settings instance."""
    return Settings()
