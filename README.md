# CivicBridge

**From civic chaos to verified action.**

CivicBridge is a civic intelligence platform for India that transforms unstructured citizen reports (text descriptions and photographs) into structured, evidence-assessed, and actionable records.

## Phase Status

- **Phase 01 (Complete):** Product shell, editorial UI, report form, demo dashboard & incident details, FastAPI foundation, and multi-stage Dockerfile.
- **Phase 02 (Complete):** Multimodal Google Gemini extraction (`google-genai`), `POST /api/reports/analyze`, Pydantic structured output validation, and live `/report` frontend integration.
- **Phase 03 (Complete):** Deterministic verification engine (`POST /api/reports/verify`), conservative duplicate candidate detection, and two-stage extraction vs. verification UI in `AnalysisResults.tsx`.
- **Phase 04 (Code Complete — Live Supabase Credentials Required):** Supabase PostgreSQL persistence (`reports`, `evidence`, `verification_results`, `report_activity`), private `civic-evidence` bucket with short-lived signed URLs, DB-backed duplicate detection, and live Dashboard & Incident Details integration.

## Phase 02 Architecture

- `frontend/`: React + TypeScript (strict mode) + Vite + Tailwind CSS + React Router + Lucide React
  - `/report` submits `multipart/form-data` to `POST /api/reports/analyze` and renders structured extraction results via `AnalysisResults.tsx` with explicit pending-verification notices.
- `backend/`: Python + FastAPI + Pydantic + Uvicorn
  - `app/services/gemini_service.py`: Official `google-genai` SDK wrapper with strict epistemic system instructions, untrusted-input delimiting, request timeouts, and safe HTTP error mapping.
  - `app/services/extraction.py`: `GeminiExtractionService` enforcing non-empty input and `processing_status="awaiting_verification"`.
  - `app/api/routes/reports.py`: `POST /api/reports/analyze` with magic-byte image validation (JPEG, PNG, WebP, max 5 MB) and no temporary file retention.
  - `app/schemas/report.py`: `CivicAnalysisExtraction` and `CivicAnalysisResponse` Pydantic contracts.

## Environment Variables

Copy `.env.example` to `.env` in `backend/` (or project root):

| Variable | Description | Default |
|---|---|---|
| `GEMINI_API_KEY` | Google Gemini API key (backend only) | `""` |
| `GEMINI_MODEL` | Multimodal Gemini model identifier | `gemini-2.5-flash` |
| `GEMINI_TIMEOUT_SECONDS` | Request timeout in seconds | `30.0` |
| `SUPABASE_URL` | Supabase project URL (backend only) | `""` |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service-role key (backend only) | `""` |
| `SUPABASE_STORAGE_BUCKET` | Private Supabase Storage bucket name | `civic-evidence` |
| `CORS_ORIGINS` | Comma-separated allowed frontend origins | `http://localhost:5173,http://127.0.0.1:5173` |
| `PORT` | Backend server port | `8080` |

## Local Setup & Running

### 1. Backend

```bash
cd backend
python -m venv .venv
# Windows PowerShell:
.venv\Scripts\Activate.ps1
# macOS/Linux:
# source .venv/bin/activate

pip install -r requirements.txt
uvicorn app.main:app --reload --port 8080
```

Set `GEMINI_API_KEY` in `.env` (or environment) to enable live Gemini extraction.

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
```

Frontend dev server runs at `http://localhost:5173` and proxies `/api` to `http://127.0.0.1:8080`.

## API Endpoints

### `GET /api/health`
Returns service status, version (`0.2.0`), and integration readiness (`gemini_extraction: "configured" | "missing_api_key"`).

### `POST /api/reports/analyze`
Accepts `multipart/form-data`:
- `description` (optional if `image` provided; max 4000 chars)
- `state` (optional)
- `city` (optional)
- `locality` (optional)
- `observed_at` (optional ISO `YYYY-MM-DD`)
- `image` (optional; genuine JPEG, PNG, or WebP; max 5 MB)

Error codes:
- `400`: Invalid or empty input / invalid date
- `413`: Image exceeds 5 MB
- `415`: Unsupported media type or spoofed image content
- `422`: Malformed or schema-invalid AI response
- `429`: Gemini quota or rate limit exceeded
- `502`: Upstream AI or network failure
- `503`: Gemini API key missing, model unavailable, or request timeout

### `POST /api/reports/verify`
Accepts the `CivicAnalysisResponse` payload (plus optional `observed_at`, `has_image`, and `existing_candidates`) and runs deterministic Python checks (`DeterministicVerificationEngine` & `ConservativeDuplicateDetector`) without calling Gemini.

Returns `DeterministicVerificationResponse` with:
- `verification_status`: `evidence_sufficient` (sufficient for human review, not proof of truth), `needs_information`, or `unverified`
- `checks_performed`, `passed_checks`, `failed_checks`, `warnings`, `missing_information`, `inconsistencies`, `duplicate_candidates`, `human_review_required: true`, and `explanation`

### Phase 04 Persistence Endpoints
- `POST /api/reports`: Persist an analyzed and verified report (`multipart/form-data`), upload optional image to private `civic-evidence` bucket, generate unique `CB-YYYY-XXXXXXXX` reference, and record initial activity.
- `GET /api/reports`: Paginated report listing (`page`, `page_size <= 50`, `search`, `category`, `state`, `city`, `status`, `verification_status`).
- `GET /api/reports/{id}` & `GET /api/reports/reference/{reference}`: Sanitized report details, latest verification record, safe evidence metadata, and activity timeline.
- `GET /api/reports/{id}/evidence`: Generate a short-lived signed URL (60s TTL) for private evidence viewing.
- `PATCH /api/reports/{id}/status`: Apply explicitly permitted non-authoritative status transitions (`draft -> awaiting_human_review`, `needs_information -> awaiting_human_review`, `awaiting_human_review -> archived`).

## Testing & Verification

- **Backend (mocked Gemini, no API key required):**
  ```bash
  cd backend
  pytest -v
  ```
- **Frontend:**
  ```bash
  cd frontend
  npm run typecheck
  npm run lint
  npm run build
  ```

## Security Considerations & Current Limitations

- `GEMINI_API_KEY` is read exclusively on the backend and never logged or sent to the browser.
- Citizen text and images are delimited as untrusted input; prompt-injection instructions are ignored by system instructions.
- Uploaded images are validated via magic bytes in memory without writing temporary files to disk.
- **Limitations:** Reports are not persisted yet (Phase 04), so duplicate detection only compares against candidate records supplied in the verification request. Neither AI extraction nor deterministic completeness checks constitute proof of real-world authenticity or government confirmation.
