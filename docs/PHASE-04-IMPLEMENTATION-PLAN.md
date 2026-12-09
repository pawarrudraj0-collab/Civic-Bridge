# CivicBridge — Phase 04 Implementation Plan: Supabase Persistence & Report Lifecycle

## 1. Existing Implementation Audit
- **Backend (`backend/app/`):**
  - `main.py`: FastAPI application with CORS, structured JSON logging, centralized exception handlers (`AppError`), and SPA static bundle support.
  - `core/config.py`: `Settings` via `pydantic-settings` (`GEMINI_API_KEY`, `GEMINI_MODEL`, `CORS_ORIGINS`). No Supabase settings yet.
  - `api/routes/health.py`: `GET /api/health` reporting `database_supabase: "planned_phase_04"`.
  - `api/routes/reports.py`: Implements `POST /api/reports/analyze` (Gemini multimodal extraction + magic-byte image validation) and `POST /api/reports/verify` (deterministic verification + conservative duplicate detection).
  - `services/storage.py`: Contains only `EvidenceStorageService` ABC and `UnconfiguredEvidenceStorageService` placeholder.
  - `database/schema.sql`: Placeholder comment file.
- **Frontend (`frontend/src/`):**
  - `pages/ReportSubmissionPage.tsx` & `components/AnalysisResults.tsx`: Performs Stage 1 (Gemini extraction) and Stage 2 (deterministic verification), but does not persist reports.
  - `pages/DashboardPage.tsx` & `pages/IncidentDetailsPage.tsx`: Currently read from `DEMO_REPORTS` in `src/data/demoReports.ts`.

## 2. Proposed Database Design (`database/schema.sql`)
Four relational tables in Supabase PostgreSQL (`public` schema):
1. **`reports`**:
   - `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
   - `report_reference TEXT NOT NULL UNIQUE` (backend-generated, e.g., `CB-2026-XXXXXXXX`)
   - `title TEXT NOT NULL`, `description TEXT NOT NULL`, `category TEXT NOT NULL`, `severity TEXT NOT NULL`
   - `incident_type TEXT`, `state TEXT`, `city TEXT`, `locality TEXT`, `observed_at DATE`
   - `status TEXT NOT NULL` (`draft`, `needs_information`, `awaiting_human_review`, `in_review`, `archived`)
   - `verification_status TEXT NOT NULL` (`evidence_sufficient`, `needs_information`, `unverified`)
   - `ai_extraction JSONB` (stores sanitized extraction details: `user_provided_facts`, `visual_observations`, `suggested_department`, `image_consistency`, `uncertainties`)
   - `created_at TIMESTAMPTZ NOT NULL DEFAULT now()`, `updated_at TIMESTAMPTZ NOT NULL DEFAULT now()`
2. **`evidence`**:
   - `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
   - `report_id UUID NOT NULL REFERENCES reports(id) ON DELETE CASCADE`
   - `storage_path TEXT NOT NULL UNIQUE`, `original_filename TEXT NOT NULL`, `mime_type TEXT NOT NULL`, `file_size INTEGER NOT NULL`
   - `evidence_metadata JSONB NOT NULL DEFAULT '{}'::jsonb`, `created_at TIMESTAMPTZ NOT NULL DEFAULT now()`
3. **`verification_results`**:
   - `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
   - `report_id UUID NOT NULL REFERENCES reports(id) ON DELETE CASCADE`
   - `verification_status TEXT NOT NULL`, `overall_result TEXT NOT NULL`, `explanation TEXT NOT NULL`
   - `checks_performed JSONB NOT NULL DEFAULT '[]'::jsonb`, `passed_checks JSONB NOT NULL DEFAULT '[]'::jsonb`, `failed_checks JSONB NOT NULL DEFAULT '[]'::jsonb`
   - `missing_information JSONB NOT NULL DEFAULT '[]'::jsonb`, `inconsistencies JSONB NOT NULL DEFAULT '[]'::jsonb`, `warnings JSONB NOT NULL DEFAULT '[]'::jsonb`
   - `duplicate_candidates JSONB NOT NULL DEFAULT '[]'::jsonb`, `human_review_required BOOLEAN NOT NULL DEFAULT true`
   - `created_at TIMESTAMPTZ NOT NULL DEFAULT now()`
   - Preserves historical verification runs (append-only).
4. **`report_activity`**:
   - `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
   - `report_id UUID NOT NULL REFERENCES reports(id) ON DELETE CASCADE`
   - `activity_type TEXT NOT NULL`, `description TEXT NOT NULL`, `metadata JSONB NOT NULL DEFAULT '{}'::jsonb`, `created_at TIMESTAMPTZ NOT NULL DEFAULT now()`

## 3. API Changes (`backend/app/api/routes/reports.py`)
Preserve `GET /api/health`, `POST /api/reports/analyze`, and `POST /api/reports/verify`.
- Extend `POST /api/reports/verify`: optionally fetch recent reports from Supabase (`limit=50`) for real server-side duplicate detection when Supabase is configured (ignoring untrusted client `existing_candidates` when DB is active, or falling back gracefully).
- `POST /api/reports`: Multipart endpoint persisting an analyzed + verified report, generating a collision-safe `CB-YYYY-XXXXXXXX` reference, uploading optional validated image to private bucket `civic-evidence`, inserting `reports`, `evidence` (if present), `verification_results`, and `report_activity`, with compensating storage cleanup if DB insertion fails.
- `GET /api/reports`: Paginated list (`page`, `page_size` capped at 50) with `search`, `category`, `state`, `city`, `status`, and `verification_status` filters.
- `GET /api/reports/{id}`: Full sanitized report detail with latest verification result, safe evidence metadata (no storage bucket secrets or permanent URLs), and chronological activity timeline.
- `GET /api/reports/reference/{reference}`: Lookup by public `CB-...` reference.
- `GET /api/reports/{id}/evidence`: Generates a short-lived signed URL (60 seconds TTL) for private bucket `civic-evidence`.
- `PATCH /api/reports/{id}/status`: Allows only safe, explicitly permitted transitions (`draft -> awaiting_human_review`, `needs_information -> awaiting_human_review`, `awaiting_human_review -> archived`); rejects attempts to mark reports `resolved` or `officially_verified`.

## 4. Security Model
- Row Level Security (RLS) enabled on all four tables (`reports`, `evidence`, `verification_results`, `report_activity`).
- No `anon` or `authenticated` unrestricted policies; FastAPI acts as the sole trusted backend boundary using `SUPABASE_SERVICE_ROLE_KEY` exclusively on the server.
- Private `civic-evidence` storage bucket with no public read access; short-lived signed URLs issued only via `GET /api/reports/{id}/evidence`.
- Zero `SUPABASE_SERVICE_ROLE_KEY` or `GEMINI_API_KEY` in frontend source or `VITE_` env vars.

## 5. Frontend Changes
- `ReportSubmissionPage.tsx` & `AnalysisResults.tsx`: Add "Save & Submit Report" persistence step after verification, showing loading, duplicate-submit prevention, confirmation card with `report_reference`, status, and link to `/reports/:id`.
- `DashboardPage.tsx`: Replace `DEMO_REPORTS` with `GET /api/reports` (real listings, search, category/state/city/status filters, pagination, loading skeletons, empty state, error/retry state).
- `IncidentDetailsPage.tsx`: Fetch real report via `GET /api/reports/{id}`, fetch signed evidence URL via `GET /api/reports/{id}/evidence` on demand, and clearly separate: (1) AI interpretations, (2) Deterministic validation, (3) Human review status, and (4) Official government confirmation (none).

## 6. Testing Strategy
- Backend `pytest` with mocked Supabase client/repository & storage dependencies covering all new endpoints, validation, partial-failure compensation, sanitization, status transition restrictions, and Supabase unavailable handling (`503`).
- Frontend `npm run typecheck`, `npm run lint`, and `npm run build`.
- Clearly document in `docs/PHASE-04-TEST-REPORT.md` that live Supabase integration requires project credentials in `.env`.
