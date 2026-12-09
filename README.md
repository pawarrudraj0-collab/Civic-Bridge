# CivicBridge — From Civic Chaos to Verified Action

> **Track:** PromptWars × MACBEASE Hackathon — *"From Chaos to Action – The Gemini Life Bridge"*  
> **Live Deployed Application:** [https://civic-bridge-f5jl.onrender.com/](https://civic-bridge-f5jl.onrender.com/)  
> **API Health Endpoint:** [https://civic-bridge-f5jl.onrender.com/api/health](https://civic-bridge-f5jl.onrender.com/api/health)  
> **GitHub Repository:** [https://github.com/pawarrudraj0-collab/Civic-Bridge](https://github.com/pawarrudraj0-collab/Civic-Bridge)

![FastAPI](https://img.shields.io/badge/Backend-FastAPI%20%2B%20Pydantic%20v2-009688?style=flat-square)
![React](https://img.shields.io/badge/Frontend-React%2018%20%2B%20TypeScript-3178C6?style=flat-square)
![Google Gemini](https://img.shields.io/badge/AI-Google%20Gemini%203.x%20Cascade-4285F4?style=flat-square)
![Supabase](https://img.shields.io/badge/Database%20%26%20Storage-Supabase%20PostgreSQL%20%2B%20RLS-3ECF8E?style=flat-square)
![Pytest](https://img.shields.io/badge/Tests-50%2F50%20Pytest%20Passing-526B43?style=flat-square)
![Docker](https://img.shields.io/badge/Container-Multi--Stage%20Docker-2496ED?style=flat-square)

CivicBridge is an editorial civic intelligence platform for India that transforms messy, unstructured citizen inputs—plain-language rants, `en-IN` browser voice dictation, and field photographs—into structured, deterministically verified, and human-review-ready civic dossiers. It strictly separates **AI extraction** from **deterministic rule verification** and **official government confirmation**, never claiming municipal endorsement or automated filing.

---

## 1. Problem Statement Alignment (*"From Chaos to Action"*)

Citizens reporting civic hazards (potholes, open drains, garbage dumps, broken streetlights, waterlogging) rarely write clean, structured tickets. CivicBridge bridges unstructured real-world chaos into four concrete, verifiable outputs:

| Problem Statement Stage | Deliverable & Capability | Exact Implementation Files |
|---|---|---|
| **Messy Unstructured Inputs** | Free-text descriptions, browser-native Web Speech voice dictation (`en-IN`), one-click sample messy presets, and client-side compressed JPEG/PNG/WebP photos (≤ 5 MB, auto-scaled ≤ 1280 px) | [`frontend/src/pages/ReportSubmissionPage.tsx`](frontend/src/pages/ReportSubmissionPage.tsx), [`frontend/src/utils/imageCompression.ts`](frontend/src/utils/imageCompression.ts) |
| **Structured Summaries** | Gemini 3.x multimodal extraction produces strict JSON (`category`, `incident_type`, `severity`, `title`, `description`, `suggested_department`) separating `user_provided_facts` from `visual_observations` | [`backend/app/services/gemini_service.py`](backend/app/services/gemini_service.py), [`backend/app/schemas/report.py`](backend/app/schemas/report.py) |
| **Synced Action Checklists** | Interactive **Recommended Field & Escalation Checklist** persisted per report in `localStorage` (`civicbridge_checklist_<id>`); checked state (`[x]` / `[ ]`) syncs live into copied notices and email dispatches | [`frontend/src/pages/IncidentDetailsPage.tsx`](frontend/src/pages/IncidentDetailsPage.tsx), [`frontend/src/components/AnalysisResults.tsx`](frontend/src/components/AnalysisResults.tsx) |
| **Public Hazard & Duplicate Alerts** | Prominent **PUBLIC HAZARD ALERT** banners on `high`/`critical` incidents and **DUPLICATE / CLUSTER ALERT** callouts when conservative similarity detects existing DB matches | [`frontend/src/pages/IncidentDetailsPage.tsx`](frontend/src/pages/IncidentDetailsPage.tsx), [`frontend/src/pages/DashboardPage.tsx`](frontend/src/pages/DashboardPage.tsx), [`backend/app/services/duplicate_detection.py`](backend/app/services/duplicate_detection.py) |
| **Municipal Escalation Forms & PDF Dossiers** | Smart city/category routing (VVMC, BMC, BBMP, PMC, MCD, GCC, GHMC, plus India-wide CPGRAMS fallback), **Copy Civic Escalation Notice**, pre-filled `mailto:` dispatch (unlocked only after verification), and Print / Save PDF dossier | [`frontend/src/utils/civicRouting.ts`](frontend/src/utils/civicRouting.ts), [`frontend/src/pages/IncidentDetailsPage.tsx`](frontend/src/pages/IncidentDetailsPage.tsx) |

---

## 2. System Architecture & 4-Stage Verification Pipeline

```mermaid
flowchart LR
    Input["Messy Citizen Input<br/>Text / en-IN Voice / Compressed Image"] --> Boundary["Security & Validation Boundary<br/>Magic-Byte Check, Rate Limiter, Security Headers"]
    Boundary -->|"POST /api/reports/analyze"| Gemini["Gemini 3.x Flash-Lite Cascade<br/>gemini-3.5-flash-lite -> 3.1-flash-lite -> 3-flash-preview -> 3.8-flash"]
    Gemini -->|"POST /api/reports/verify"| Verifier["Deterministic Python Verification Engine<br/>8 Rule-Based Checks + Conservative Duplicate Check"]
    Verifier --> Outputs["Verified Citizen Outputs<br/>Summaries, Synced Checklists, Hazard Alerts, Municipal Routing & PDF"]
    Verifier -->|"POST /api/reports"| DB["Supabase Persistence<br/>PostgreSQL (RLS) + Private Storage (60s Signed URLs)"]
```

### Pipeline Stages
1. **Ingress & Validation (`POST /api/reports/analyze`)**: Validates text lengths, `observed_at` ISO format, and genuine JPEG/PNG/WebP magic-byte signatures in memory (≤ 5 MB) without writing temporary files to disk.
2. **Multimodal Extraction**: Runs the low-latency Gemini 3.x Flash-Lite cascade with `response_mime_type="application/json"` and `response_schema=CivicAnalysisResponse`.
3. **Deterministic Verification (`POST /api/reports/verify`)**: Executes 8 pure-Python rules in [`backend/app/services/verification.py`](backend/app/services/verification.py) (`incident_category_check`, `description_completeness_check`, `location_state_city_check`, `location_locality_check`, `observation_date_check`, `image_relevance_check`, `information_consistency_check`, and `duplicate_candidate_check`) plus database-backed candidate matching in [`backend/app/services/duplicate_detection.py`](backend/app/services/duplicate_detection.py).
4. **Persistence & Sanitized Lifecycle (`POST /api/reports`, `GET /api/reports`, `PATCH /api/reports/{id}/status`)**: Generates collision-safe `CB-YYYY-XXXXXXXX` references, stores immutable verification history and activity timelines in PostgreSQL, and uploads evidence to the private `civic-evidence` bucket with rollback cleanup on partial failure.

---

## 3. AI / Gemini Engineering & Hallucination Guardrails

CivicBridge treats Gemini as a **structured extraction engine—never an authority of truth**:

- **Low-Latency Gemini 3.x Fallback Cascade** ([`backend/app/services/gemini_service.py`](backend/app/services/gemini_service.py), [`backend/app/core/config.py`](backend/app/core/config.py)): Defaults to `gemini-3.5-flash-lite` (`12s` per-attempt timeout) and automatically cascades on `429`, `503`, `504`, or timeout with `0.25s` backoff through `["gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-3-flash-preview", "gemini-3.8-flash"]`.
- **Strict Pydantic Schema Enforcement** ([`backend/app/schemas/report.py`](backend/app/schemas/report.py)): Forces structured JSON output validated by Pydantic v2 before anything reaches the frontend or verifier; malformed AI payloads return a sanitized `422` error envelope.
- **Epistemic Separation & Anti-Hallucination Rules**:
  - Explicitly separates **`user_provided_facts`** (what the citizen wrote) from **`visual_observations`** (what is visible in the photo), **`missing_information`**, and **`uncertainties`**.
  - Prompt rules forbid inventing addresses/coordinates from photos, claiming image authenticity, or assuming government submission.
  - Prompt-injection defense wraps citizen text inside `<untrusted_citizen_report>` tags and instructs the model to ignore embedded system-override attempts.
- **Deterministic Gating Isolation**: Even when Gemini extracts fields cleanly, only `DeterministicVerificationEngine` determines `evidence_sufficient`, `needs_information`, or `unverified`—and `human_review_required` remains `true` on every verified report.

---

## 4. Code Quality & Modular Architecture

- **Strict Type Safety:** Frontend enforces TypeScript strict mode (`tsc --noEmit`, `0` errors) and ESLint (`0` warnings/errors); backend uses Pydantic v2 schemas ([`backend/app/schemas/report.py`](backend/app/schemas/report.py)) and structured exception envelopes ([`backend/app/core/exceptions.py`](backend/app/core/exceptions.py)).
- **Clean Separation of Concerns:** API routes ([`backend/app/api/routes/reports.py`](backend/app/api/routes/reports.py)) delegate to dedicated services for Gemini extraction (`gemini_service.py`), deterministic verification (`verification.py`), duplicate detection (`duplicate_detection.py`), Supabase repository (`report_repository.py`), and private storage (`storage.py`).
- **XSS & Dead-Code Cleanliness:** Zero `dangerouslySetInnerHTML`, zero `console.log` calls, and all external municipal portal links enforce `target="_blank" rel="noopener noreferrer"`.

---

## 5. Efficiency & Performance Engineering

- **Low-Latency Gemini 3.x Cascade:** Primary extraction uses `gemini-3.5-flash-lite` (`12s` timeout, `0.25s` fallback backoff) with concise prompt constraints (~12 words per bullet) to minimize token-generation latency.
- **Client-Side Image Compression:** [`frontend/src/utils/imageCompression.ts`](frontend/src/utils/imageCompression.ts) downscales/compresses images exceeding 500 KB or 1280 px on their longest side via an offscreen `<canvas>` before upload.
- **HTTP GZip Compression:** [`backend/app/main.py`](backend/app/main.py) enables `GZipMiddleware(minimum_size=500)` for API JSON payloads and static frontend assets.

---

## 6. Security & Privacy Architecture (Zero-Trust Controls)

| Security Control | Implementation Details | Exact File Path |
|---|---|---|
| **Server-Side Secret Isolation** | `GEMINI_API_KEY` and `SUPABASE_SERVICE_ROLE_KEY` are loaded exclusively on the backend; zero `VITE_*` secret exposure in React or `frontend/dist/` | [`backend/app/core/config.py`](backend/app/core/config.py) |
| **Private Evidence & 60s Signed URLs** | Evidence uploads to private bucket `civic-evidence` under backend UUID paths; `storage_path` is stripped from public API responses and served only via short-lived 60s signed URLs | [`backend/app/services/storage.py`](backend/app/services/storage.py), [`backend/app/services/report_repository.py`](backend/app/services/report_repository.py) |
| **Magic-Byte Validation & Client EXIF Strip** | Backend validates genuine JPEG/PNG/WebP binary signatures in memory (≤ 5 MB); frontend `<canvas>` compression re-encodes oversized images (> 500 KB / > 1280 px), stripping EXIF camera/GPS metadata | [`backend/app/api/routes/reports.py`](backend/app/api/routes/reports.py), [`frontend/src/utils/imageCompression.ts`](frontend/src/utils/imageCompression.ts) |
| **Sliding-Window IP Rate Limiting** | Per-IP sliding-window limiter returns `429 RATE_LIMIT_EXCEEDED` on `/api/reports/analyze`, `/api/reports/verify`, and `POST /api/reports` | [`backend/app/core/rate_limit.py`](backend/app/core/rate_limit.py) |
| **Pure ASGI Security Headers** | Sets `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(self), geolocation=()`, and strict `Content-Security-Policy` (TLS/HSTS handled at Render / Cloud Run edge) | [`backend/app/core/security.py`](backend/app/core/security.py) |
| **Row Level Security (RLS)** | RLS enabled on `reports`, `evidence`, `verification_results`, and `report_activity` with explicit `service_role` grants only | [`database/schema.sql`](database/schema.sql) |
| **Safe Lifecycle & XSS-Free UI** | `PATCH /api/reports/{id}/status` blocks `officially_verified` / `resolved` transitions; React uses zero `dangerouslySetInnerHTML` and `rel="noopener noreferrer"` on all external municipal links | [`backend/app/schemas/report.py`](backend/app/schemas/report.py), [`frontend/src/pages/IncidentDetailsPage.tsx`](frontend/src/pages/IncidentDetailsPage.tsx) |

---

## 7. Accessibility (WCAG & Keyboard Navigation)

- **Keyboard Skip Link & Focus Management:** [`frontend/src/components/Layout.tsx`](frontend/src/components/Layout.tsx) provides a `Skip to main content` link targeting `<main id="main-content" tabIndex={-1}>`, paired with global `*:focus-visible` outlines in [`frontend/src/index.css`](frontend/src/index.css).
- **Accessible Controls & Toggle States:** Every `<input>`, `<select>`, `<textarea>`, and `<button>` has an explicit `<label htmlFor>` or `aria-label`; interactive toggles (theme switcher and `en-IN` voice dictation) expose `aria-pressed`.
- **Live Status & Error Announcements:** Dynamic voice dictation feedback, AI analysis progress, and duplicate alerts use `role="status"` with `aria-live="polite"`, while validation and API errors use `role="alert"`.

---

## 8. Testing, Automated Verification & Production Deployment

### Verification Metrics
- **Backend (`pytest -v`):** **50 / 50 passing** covering multimodal text/image/WebP extraction, malformed input & error envelopes, Gemini 3.x fallback cascade, 8-rule deterministic verification, duplicate detection, Supabase persistence/rollback, status transition locks, rate limiting, security headers, and GZip compression.
- **Frontend**: **0 TypeScript errors** (`npm run typecheck`), **0 ESLint warnings/errors** (`npm run lint`), and clean Vite production bundle (`npm run build`).

### Multi-Stage Docker Architecture
[`Dockerfile`](Dockerfile) builds the React + Vite frontend (`Node 22`), installs Python dependencies (`Python 3.12-slim`), copies `frontend/dist` into FastAPI's `static/` directory, and runs Uvicorn on `0.0.0.0:$PORT` (default `8080`) as a single full-stack container for Render and Google Cloud Run.

### Local Development Quickstart

1. **Configure Supabase**: Run [`database/schema.sql`](database/schema.sql) in your Supabase SQL Editor to create the 4 RLS-protected tables and private `civic-evidence` bucket.
2. **Configure Environment**: Copy `.env.example` to `.env` in the repo root and set `GEMINI_API_KEY`, `SUPABASE_URL`, and `SUPABASE_SERVICE_ROLE_KEY` (never commit `.env`).

| Variable | Description | Default |
|---|---|---|
| `GEMINI_API_KEY` | Google Gemini API key (backend only) | `""` |
| `GEMINI_MODEL` | Primary Gemini model | `gemini-3.5-flash-lite` |
| `GEMINI_TIMEOUT_SECONDS` | Per-attempt Gemini request timeout (seconds) | `12` |
| `SUPABASE_URL` | Supabase project HTTPS URL (backend only) | `""` |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service-role key (backend only) | `""` |
| `SUPABASE_STORAGE_BUCKET` | Private Supabase Storage bucket name | `civic-evidence` |
| `CORS_ORIGINS` | Comma-separated allowed origins | `http://localhost:5173,http://127.0.0.1:5173` |
| `PORT` | HTTP server port | `8080` |

3. **Run Backend & Frontend**:
```bash
# Terminal 1 — Backend
cd backend
python -m venv .venv
# Windows: .venv\Scripts\Activate.ps1 | macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000

# Terminal 2 — Frontend
cd frontend
npm install
npm run dev
```

4. **Run All Automated Checks**:
```bash
cd backend && pytest -v
cd ../frontend && npm run typecheck && npm run lint && npm run build
```

---

## 9. Honest Scope & Limitations

- **No Fake Authority Claims**: CivicBridge prepares citizen dossiers and routes them to public municipal portals; it does not auto-submit to government APIs or verify physical authenticity.
- **Anonymous Intake**: User accounts and moderator login are intentionally out of scope for this phase; `officially_verified` and `resolved` status transitions are disabled at the API boundary.
- **Single-Instance Rate Limiter**: The sliding-window IP rate limiter runs in-memory per container; multi-instance deployments should back it with Redis.
