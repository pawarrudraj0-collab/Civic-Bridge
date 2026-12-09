"""Placeholder service interface for evidence photograph storage (Phase 04)."""

from abc import ABC, abstractmethod

from app.core.exceptions import NotImplementedFeatureError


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
        """Resolve a storage key to a retrievable URL."""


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
