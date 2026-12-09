"""Evidence photograph storage service (Phase 04 Supabase Storage)."""

import asyncio
import logging
import re
import uuid
from abc import ABC, abstractmethod
from pathlib import PurePosixPath
from typing import Any, Optional

from app.core.exceptions import AppError, NotImplementedFeatureError

logger = logging.getLogger("civicbridge.storage")

_MIME_TO_EXT = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
}


def sanitize_filename(filename: Optional[str]) -> str:
    """Sanitize client-provided filename for safe metadata display only."""
    if not filename:
        return "evidence-upload"
    base = PurePosixPath(filename.replace("\\", "/")).name
    cleaned = re.sub(r"[^A-Za-z0-9._-]", "_", base).strip("._")
    return (cleaned or "evidence-upload")[:120]


def build_safe_storage_path(report_id: str, mime_type: str) -> str:
    """Generate a backend-controlled, collision-safe storage path."""
    ext = _MIME_TO_EXT.get(mime_type, "bin")
    return f"reports/{report_id}/{uuid.uuid4().hex}.{ext}"


class EvidenceStorageService(ABC):
    """Abstract interface for persisting and retrieving uploaded evidence files."""

    @abstractmethod
    async def store_evidence(
        self,
        report_id: str,
        filename: str,
        content_type: str,
        data: bytes,
    ) -> str:
        """Persist evidence bytes and return an opaque storage key."""

    @abstractmethod
    async def get_evidence_url(self, storage_key: str) -> str:
        """Resolve a storage key to a short-lived signed URL."""


class SupabaseEvidenceStorageService(EvidenceStorageService):
    """Private Supabase Storage implementation for civic evidence."""

    def __init__(
        self,
        client: Any,
        bucket_name: str = "civic-evidence",
        signed_url_ttl_seconds: int = 60,
    ) -> None:
        self._client = client
        self._bucket = bucket_name
        self._ttl = signed_url_ttl_seconds

    async def store_evidence(
        self,
        report_id: str,
        filename: str,
        content_type: str,
        data: bytes,
    ) -> str:
        if content_type not in _MIME_TO_EXT:
            raise AppError(
                message="Unsupported evidence MIME type.",
                code="UNSUPPORTED_MEDIA_TYPE",
                status_code=415,
            )

        storage_path = build_safe_storage_path(report_id, content_type)

        try:
            await asyncio.to_thread(
                lambda: self._client.storage.from_(self._bucket).upload(
                    path=storage_path,
                    file=data,
                    file_options={"content-type": content_type, "upsert": "false"},
                )
            )
            return storage_path
        except AppError:
            raise
        except Exception as exc:
            logger.warning("Failed to upload evidence to Supabase Storage")
            raise AppError(
                message="Failed to store evidence photograph securely.",
                code="STORAGE_UPLOAD_FAILED",
                status_code=502,
            ) from exc

    async def delete_evidence(self, storage_key: str) -> None:
        """Best-effort compensating cleanup if database persistence fails."""
        try:
            await asyncio.to_thread(
                lambda: self._client.storage.from_(self._bucket).remove([storage_key])
            )
        except Exception:
            logger.warning(
                "Compensating storage cleanup failed",
                extra={"extra_fields": {"storage_key": storage_key}},
            )

    async def get_evidence_url(self, storage_key: str) -> str:
        """Generate a short-lived signed URL for private evidence viewing."""
        try:
            result = await asyncio.to_thread(
                lambda: self._client.storage.from_(self._bucket).create_signed_url(
                    storage_key, self._ttl
                )
            )
            signed_url = (
                result.get("signedURL") or result.get("signedUrl")
                if isinstance(result, dict)
                else None
            )
            if not signed_url:
                raise AppError(
                    message="Unable to generate signed evidence URL.",
                    code="STORAGE_URL_FAILED",
                    status_code=502,
                )
            return str(signed_url)
        except AppError:
            raise
        except Exception as exc:
            logger.warning("Failed to create signed evidence URL")
            raise AppError(
                message="Unable to access private evidence storage.",
                code="STORAGE_URL_FAILED",
                status_code=502,
            ) from exc


class UnconfiguredEvidenceStorageService(EvidenceStorageService):
    """Phase 01 placeholder that explicitly rejects unimplemented storage calls."""

    async def store_evidence(
        self,
        report_id: str,
        filename: str,
        content_type: str,
        data: bytes,
    ) -> str:
        raise NotImplementedFeatureError(
            feature="Evidence storage",
            target_phase="Phase 04",
        )

    async def get_evidence_url(self, storage_key: str) -> str:
        raise NotImplementedFeatureError(
            feature="Evidence storage URL resolution",
            target_phase="Phase 04",
        )
