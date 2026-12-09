# CivicBridge

**From civic chaos to verified action.**

> Built for **PromptWars x In AI Era** (*"From Chaos to Action – The Gemini Life Bridge"*).

CivicBridge is a civic intelligence platform for India that bridges messy, unstructured citizen incident reports—plain-language text and field photographs—into structured, deterministically audited, and human-review-ready civic dossiers.

---

## Why CivicBridge?

Citizen grievances across Indian municipalities arrive as fragmented text and unverified photographs. Existing portals either dump raw complaints into queues without structure or blindly trust AI summaries.

CivicBridge enforces a **strict epistemic boundary** between four distinct stages:

1. **AI Extraction (`gemini-3-flash-preview`):** Parses unstructured text and/or photographs into structured JSON (`category`, `incident_type`, `severity`, `user_provided_facts` vs. `visual_observations`, `missing_information`, `uncertainties`), while treating all citizen input as untrusted data.
2. **Deterministic Verification (Rule-Based Python Engine):** Independently audits completeness (category, description, state/city/locality, observation date, visual relevance), detects internal contradictions, and runs conservative duplicate candidate matching against stored PostgreSQL records—without calling an LLM.
3. **Human Review Required:** Every report carries `human_review_required: true` and an explicit lifecycle state (`draft`, `needs_information`, `awaiting_human_review`, `archived`).
4. **No Fake Official Claims:** CivicBridge explicitly states that neither AI extraction nor deterministic completeness checks constitute proof of real-world authenticity or official municipal acceptance.

---

## System Architecture

```text
Citizen Browser (React 18 + TypeScript + Tailwind CSS)
        │  multipart/form-data & JSON over HTTPS
        ▼
FastAPI Trusted Boundary (Python + Pydantic v2 + SecurityHeaders + RateLimiter)
   ├── POST /api/reports/analyze  ──► Google Gemini (google-genai SDK, structured JSON)
   ├── POST /api/reports/verify   ──► DeterministicVerificationEngine + ConservativeDuplicateDetector
   ├── POST /api/reports          ──► Supabase PostgreSQL (RLS) + Private Bucket (civic-evidence)
   ├── GET  /api/reports          ──► Paginated Search & Filter API
   ├── GET  /api/reports/{id}     ──► Sanitized Dossier + Verification History + Activity Timeline
   └── GET  /api/reports/{id}/evidence ──► Short-lived Signed URL (60s TTL)
```

---

## Tech Stack

- **Frontend:** React 18, TypeScript (strict mode), Vite, Tailwind CSS, React Router, Lucide React
- **Backend:** Python, FastAPI, Pydantic v2, Uvicorn, `google-genai`, `supabase`
- **Database & Private Storage:** Supabase PostgreSQL (RLS enabled on all 4 tables) + private `civic-evidence` bucket
- **Container & Deployment:** Multi-stage `Dockerfile` (Node 22 frontend build → Python 3.12-slim serving `/api/*` and compiled SPA on `0.0.0.0:$PORT`) targeting Google Cloud Run

---

## Security & Privacy Controls

- **Zero Frontend Secrets:** `GEMINI_API_KEY` and `SUPABASE_SERVICE_ROLE_KEY` live exclusively on the FastAPI backend. No `VITE_` secret variables exist.
- **Row Level Security (RLS):** Enabled on `reports`, `evidence`, `verification_results`, and `report_activity` with no permissive `anon` or `authenticated` policies; explicit `service_role` table grants isolate access to the FastAPI boundary.
- **Private Evidence Storage:** `civic-evidence` bucket (`public = false`, 5 MB limit, JPEG/PNG/WebP only). FastAPI validates uploaded images via **magic-byte inspection** in memory (never trusting file extensions and never leaving temp files), generates backend UUID paths, and issues 60-second signed URLs on demand.
- **Hardened HTTP Middleware & Rate Limiting:** Security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, strict `Content-Security-Policy`) and sliding-window per-IP rate limiting on `/api/reports/analyze`, `/api/reports/verify`, and `POST /api/reports`.
- **Safe Status Transitions:** `PATCH /api/reports/{id}/status` enforces an explicit non-authoritative transition allowlist and rejects attempts to mark reports `resolved` or `officially_verified`.

---

## Environment Variables

Copy `.env.example` to `.env` in the repository root (never commit `.env`):

| Variable | Description | Default |
|---|---|---|
| `GEMINI_API_KEY` | Google Gemini API key (backend only) | `""` |
| `GEMINI_MODEL` | Multimodal Gemini model identifier (cascades to `gemini-3.5-flash-lite` / `3.1-flash-lite` / `3.8-flash` on 503/429/504) | `gemini-3-flash-preview` |
| `GEMINI_TIMEOUT_SECONDS` | Gemini request timeout (seconds) | `45` |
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
