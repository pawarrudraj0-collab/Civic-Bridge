# CivicBridge — Phase 04 Security Model

## 1. Trust Boundary Architecture
- **Trusted Boundary:** The FastAPI backend (`backend/`) is the sole component permitted to communicate with Supabase PostgreSQL and Supabase Storage.
- **Untrusted Client:** The React frontend (`frontend/`) never imports `@supabase/supabase-js`, never receives `SUPABASE_SERVICE_ROLE_KEY`, and never receives `GEMINI_API_KEY`. No `VITE_` environment variables hold secrets.

## 2. Row Level Security (RLS)
- RLS is enabled (`ALTER TABLE ... ENABLE ROW LEVEL SECURITY`) on all four application tables:
  - `public.reports`
  - `public.evidence`
  - `public.verification_results`
  - `public.report_activity`
- No permissive policies are granted to `anon` or `authenticated` roles, preventing direct client-side table enumeration or mutation.
- No `SECURITY DEFINER` bypass functions are used.

## 3. Private Evidence Storage (`civic-evidence`)
- The `civic-evidence` bucket is configured with `public = false`, `file_size_limit = 5242880` (5 MB), and `allowed_mime_types = ['image/jpeg', 'image/png', 'image/webp']`.
- Uploaded files are validated in FastAPI by inspecting magic bytes (not filename extensions).
- Client-provided filenames are sanitized for metadata display only; storage paths use backend-generated UUID keys (`reports/<report_id>/<uuid>.<ext>`).
- Permanent public URLs are never generated or stored. `GET /api/reports/{id}/evidence` issues a short-lived signed URL (60 seconds TTL).

## 4. Public Response Sanitization & Status Restrictions
- Public report endpoints strip internal storage bucket paths (`storage_path`) and return only safe metadata (`id`, `original_filename`, `mime_type`, `file_size`, `created_at`).
- `PATCH /api/reports/{id}/status` enforces an explicit transition allowlist (`draft -> awaiting_human_review`, `needs_information -> awaiting_human_review`, `awaiting_human_review -> archived`). Anonymous callers cannot mark reports `resolved` or `officially_verified`.

## 5. Known Limitations (Anonymous Submission Model)
- User authentication is intentionally deferred beyond Phase 04. Because submissions are anonymous, ownership-based editing or deletion by individual citizens is not supported; status transitions are restricted to safe non-authoritative states until authenticated municipal/moderator workflows are introduced.
