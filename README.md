# CivicBridge

**From civic chaos to verified action.**

> Built for **PromptWars x In AI Era** (*"From Chaos to Action – The Gemini Life Bridge"*).
>
> **Live Deployed URL:** https://civic-bridge-f5jl.onrender.com/

CivicBridge is a civic intelligence platform for India that transforms messy, unstructured citizen incident reports—plain-language text, voice dictation (`en-IN`), and field photographs—into structured, deterministically verified, and human-review-ready civic dossiers.

---

## Problem Statement Alignment

| Stage | Capability in CivicBridge | Implementation |
|---|---|---|
| **Messy Unstructured Inputs** | Plain-language text, Web Speech voice dictation (`en-IN`), one-click sample presets, and client-side compressed JPEG/PNG/WebP field photographs (≤ 5 MB, auto-scaled ≤ 1280px) | `frontend/src/pages/ReportSubmissionPage.tsx`, `frontend/src/utils/imageCompression.ts` |
| **Gemini 3.x Multimodal Extraction** | Extracts structured JSON (`category`, `incident_type`, `severity`, `user_provided_facts` vs. `visual_observations`, `missing_information`, `uncertainties`) with 3.x fallback cascade | `backend/app/services/gemini_service.py` |
| **Deterministic Verification** | Pure-Python rule engine audits completeness, temporal/location consistency, visual relevance, and conservative duplicate candidates against stored DB records | `backend/app/services/verification.py`, `backend/app/services/duplicate_detection.py` |
| **Summaries & Checklists** | Structured dossier summary + interactive **Recommended Field & Escalation Checklist** persisted in `localStorage` (`civicbridge_checklist_<id>`) | `frontend/src/pages/IncidentDetailsPage.tsx` |
| **Explicit Civic Alerts** | High-severity **PUBLIC HAZARD ALERT** banners (on `/dashboard` & `/reports/:id`) and **DUPLICATE / CLUSTER ALERT** callouts | `frontend/src/pages/IncidentDetailsPage.tsx`, `frontend/src/pages/DashboardPage.tsx` |
| **Escalation Forms & Routing** | Smart city/category routing (VVMC, BMC, BBMP, PMC, MCD, GCC, GHMC, CPGRAMS fallback), **Copy Civic Escalation Notice**, `mailto:` dispatch, and Print/PDF export | `frontend/src/utils/civicRouting.ts`, `frontend/src/pages/IncidentDetailsPage.tsx` |

---

## Architecture

```mermaid
flowchart LR
    Citizen["Citizen Browser<br/>React 18 + TS + Web Speech API"] -->|"multipart/form-data & JSON"| FastAPI["FastAPI Trusted Boundary<br/>SecurityHeaders + RateLimiter + Pydantic"]
    FastAPI -->|"POST /api/reports/analyze"| Gemini["Google Gemini 3.x Cascade<br/>3.5-flash-lite -> 3.1-flash-lite -> 3-flash-preview -> 3.8-flash"]
    FastAPI -->|"POST /api/reports/verify"| Verifier["Deterministic Verification Engine<br/>+ Conservative Duplicate Detector"]
    FastAPI -->|"POST/GET/PATCH /api/reports"| Postgres["Supabase PostgreSQL (RLS)<br/>reports · evidence · verification_results · report_activity"]
    FastAPI -->|"Private Upload & 60s Signed URL"| Storage["Supabase Storage<br/>Private Bucket: civic-evidence"]
```

---

## Tech Stack

- **Frontend:** React 18, TypeScript (strict mode), Vite, Tailwind CSS, React Router, Lucide React
- **Backend:** Python, FastAPI, Pydantic v2, Uvicorn, `google-genai`, `supabase`
- **Database & Private Storage:** Supabase PostgreSQL (RLS enabled on all 4 tables) + private `civic-evidence` bucket
- **Container & Deployment:** Multi-stage `Dockerfile` (Node 22 frontend build → Python 3.12-slim serving `/api/*` and compiled SPA on `0.0.0.0:$PORT`) targeting Google Cloud Run

---

## Security & Privacy Controls

| Control | Description | File Path |
|---|---|---|
| **Pure ASGI Security Headers** | Sets `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy: camera=(), microphone=(self), geolocation=()`, and strict CSP | `backend/app/core/security.py` |
| **Per-IP Rate Limiting** | Sliding-window limiter (`429 RATE_LIMIT_EXCEEDED`) on `/api/reports/analyze`, `/api/reports/verify`, and `POST /api/reports` | `backend/app/core/rate_limit.py` |
| **Magic-Byte Image Validation** | Inspects genuine JPEG/PNG/WebP file signatures in memory (≤ 5 MB) without trusting extensions or writing temp files | `backend/app/api/routes/reports.py` |
| **Row Level Security (RLS)** | Enabled on `reports`, `evidence`, `verification_results`, and `report_activity`; explicit `service_role` grants only | `database/schema.sql` |
| **Private Evidence & Signed URLs** | Private `civic-evidence` bucket, backend UUID storage paths, stripped `storage_path` in public responses, 60s signed URLs | `backend/app/services/storage.py`, `backend/app/services/report_repository.py` |
| **Prompt-Injection & Error Safety** | `<untrusted_citizen_report>` delimiting + strict epistemic rules + sanitized JSON error envelopes (no raw stack traces) | `backend/app/services/gemini_service.py`, `backend/app/core/exceptions.py` |
| **Safe Lifecycle Transitions** | `PATCH /api/reports/{id}/status` enforces non-authoritative allowlist and blocks `officially_verified` / `resolved` | `backend/app/schemas/report.py` |

---

## Environment Variables

Copy `.env.example` to `.env` in the repository root (never commit `.env`):

| Variable | Description | Default |
|---|---|---|
| `GEMINI_API_KEY` | Google Gemini API key (backend only) | `""` |
| `GEMINI_MODEL` | Primary Gemini model (cascades to `gemini-3.1-flash-lite` / `3-flash-preview` / `3.8-flash`) | `gemini-3.5-flash-lite` |
| `GEMINI_TIMEOUT_SECONDS` | Gemini request timeout (seconds) | `12` |
| `SUPABASE_URL` | Supabase project HTTPS URL (backend only) | `""` |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service-role key (backend only) | `""` |
| `SUPABASE_STORAGE_BUCKET` | Private Supabase Storage bucket name | `civic-evidence` |
| `CORS_ORIGINS` | Comma-separated allowed origins | `http://localhost:5173,http://127.0.0.1:5173` |
| `PORT` | Server port (injected by Cloud Run) | `8080` |

---

## Local Development & Verification

### 1. Database Setup (Supabase)
Run [database/schema.sql](database/schema.sql) in your **Supabase Dashboard → SQL Editor** to create the 4 tables, indexes, `updated_at` trigger, RLS policies, `service_role` grants, and private `civic-evidence` bucket.

### 2. Backend
```bash
cd backend
python -m venv .venv
# Windows PowerShell: .venv\Scripts\Activate.ps1
# macOS/Linux:        source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

### 3. Frontend
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173` (proxies `/api` to `http://127.0.0.1:8000` when `VITE_API_BASE_URL` is unset).

### 4. Automated Tests & Checks
```bash
# Backend (unit + mocked integration tests)
cd backend && pytest -v

# Frontend
cd frontend && npm run typecheck && npm run lint && npm run build
```

---

## Google Cloud Run Deployment

Build and deploy the single full-stack container from Google Cloud Shell (or a machine with `gcloud` / Docker):

```bash
# 1. Build container image in Cloud Build
gcloud builds submit --tag gcr.io/<YOUR_PROJECT_ID>/civicbridge .

# 2. Deploy to Cloud Run
gcloud run deploy civicbridge \
  --image gcr.io/<YOUR_PROJECT_ID>/civicbridge \
  --platform managed \
  --region asia-south1 \
  --allow-unauthenticated \
  --port 8080 \
  --set-env-vars "APP_ENV=production,GEMINI_MODEL=gemini-3-flash-preview,SUPABASE_STORAGE_BUCKET=civic-evidence" \
  --set-secrets "GEMINI_API_KEY=GEMINI_API_KEY:latest,SUPABASE_URL=SUPABASE_URL:latest,SUPABASE_SERVICE_ROLE_KEY=SUPABASE_SERVICE_ROLE_KEY:latest"
```

---

## Honest Scope & Known Limitations

- **Anonymous citizen intake:** User accounts and moderator authentication are intentionally out of scope for this phase; status transitions are locked to non-authoritative states.
- **Human review required:** AI extraction and deterministic checks assist triage; they do not guarantee physical authenticity or official municipal acknowledgment.
- **In-memory rate limiting:** The lightweight per-IP rate limiter runs per container instance; distributed Redis rate limiting can be added for multi-instance scale.
