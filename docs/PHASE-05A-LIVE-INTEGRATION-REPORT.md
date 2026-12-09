# CivicBridge — Phase 05A Live Integration Report

## 1. Environment Audit Summary
- **Backend `.env` Detection:** `GEMINI_API_KEY`, `SUPABASE_URL` (`https://`), and `SUPABASE_SERVICE_ROLE_KEY` are all present in the root `.env` file and loaded by `backend/app/core/config.py`.
- **Gemini Model:** `gemini-2.5-flash` (live API reachable and returning valid structured JSON).
- **Supabase Database & Bucket (Verified Live):**
  - `public.reports`, `public.evidence`, `public.verification_results`, and `public.report_activity` all exist with RLS enabled and explicit `service_role` grants.
  - Private storage bucket `civic-evidence` exists with `public: false`, `file_size_limit: 5242880` (5 MB), and `allowed_mime_types: ['image/jpeg', 'image/png', 'image/webp']`.
- **Credential Isolation:** `.env` is ignored by `.gitignore`; `frontend/dist/assets/*.js` contains **0** references to `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, or `service_role`.

## 2. Tests Actually Passed Against Live Gemini (`gemini-2.5-flash`)
1. **Live Text-Only Extraction (`200 OK`):** Extracted structured fields, set `suggested_department.confirmed: false`, `processing_status: awaiting_verification`, and ignored prompt-injection instructions.
2. **Live Image-Only Extraction (`200 OK`):** Returned `category: other`, `severity: unknown`, `image_consistency.status: unclear`, and `location: {state: null, city: null, locality: null}` without hallucinating location details.
3. **Live Combined Text + Image Extraction (`200 OK`):** Returned `200 OK` with `suggested_department.confirmed: false` and explicit `uncertainties`.
4. **Empty Input Handling (`400 Bad Request`):** Safe `INVALID_INPUT` JSON error.
5. **Spoofed Image Handling (`415 Unsupported Media Type`):** Safe `UNSUPPORTED_MEDIA_TYPE` JSON error via magic-byte check.

## 3. Tests Actually Passed Against Live Supabase & E2E Workflow
1. **Schema & Bucket Verification:** All 4 tables queried (`200 OK`) and private `civic-evidence` bucket verified (`public: False`).
2. **Live Gemini → Verification → Persistence (`POST /api/reports`):** Persisted `LIVE-INTEGRATION-TEST` report with valid PNG upload (`201 Created`, generated `CB-2026-58515D87`, `activity_count: 2`, `storage_path` omitted from response).
3. **Retrieval & Dashboard Queries:** `GET /api/reports/{id}` (`200 OK`), `GET /api/reports/reference/{ref}` (`200 OK`), `GET /api/reports?search=...&state=Karnataka` (`200 OK`, `total >= 1`).
4. **Private Evidence Signed URL:** `GET /api/reports/{id}/evidence` returned a short-lived signed URL; downloading it returned `200 OK` with exact PNG bytes, while an unsigned public URL was blocked (`400`/`403`/`404`).
5. **Live DB Duplicate Detection:** `POST /api/reports/verify` queried Supabase and surfaced `CB-2026-58515D87` as a duplicate candidate (`requires_human_review: true`).
6. **Status Transition Validation:** `PATCH /api/reports/{id}/status` rejected `officially_verified` (`400`) and accepted a permitted transition (`200`, `activity_count: 3`).
7. **Cleanup Verified:** Removed the test PNG object from `civic-evidence`, deleted the `LIVE-INTEGRATION-TEST` report row (cascading to child tables), and verified `GET /api/reports/{id}` returned `404`.

## 4. Tests Passed With Mocks (`pytest`)
- **40 passed, 0 failed** (6.39s):
  - `tests/test_analyze.py`: 14 passed (mocked `genai.Client`)
  - `tests/test_verify.py`: 12 passed (deterministic verification engine, isolated from live `.env`)
  - `tests/test_persistence.py`: 9 passed (mocked `_FakeSupabaseClient` & `SupabaseEvidenceStorageService`)
  - `tests/test_services.py`: 4 passed (Phase 01 placeholder interfaces)
  - `tests/test_health.py`: 1 passed

## 5. Frontend & Security Verification
- `npm run typecheck`: **Passed** (0 errors)
- `npm run lint`: **Passed** (0 errors; 1 `react-refresh` warning in `src/context/ThemeContext.tsx`)
- `npm run build`: **Passed** (`dist/index.html`, CSS `20.09 kB`, JS `281.93 kB` in 14.43s)
- `git check-ignore -v .env`: Confirmed `.env` is ignored by `.gitignore`
- `frontend/dist/assets/*.js` secret scan: **0** credential matches

## 6. Bugs Fixed During Phase 05A
1. **Root `.env` discovery (`backend/app/core/config.py`):** Loaded both root `.env` and `backend/.env`.
2. **Unit test isolation (`backend/tests/test_verify.py`, `backend/tests/test_persistence.py`):** Isolated mocked tests from local `.env` credentials.
3. **PostgreSQL `service_role` grants (`database/schema.sql`):** Added explicit `GRANT USAGE ON SCHEMA public` and `GRANT SELECT, INSERT, UPDATE, DELETE` on all 4 tables to `service_role` while keeping RLS enabled and `anon`/`authenticated` denied.

## 7. Remaining Blocker Before Cloud Run Deployment (Phase 05B)
- **Docker CLI unavailable locally:** `docker` is not installed in this Windows environment; verify the multi-stage `Dockerfile` build using Docker Desktop or Google Cloud Build during Phase 05B.
