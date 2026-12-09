# CivicBridge — Phase 05A Issues & Remaining Blockers

1. **Resolved — Supabase Schema & `service_role` Grants:**
   - Applied `database/schema.sql` and explicit `service_role` table grants; all live database, storage, signed URL, duplicate detection, and status transition tests now pass.

2. **Remaining — Docker CLI Unavailable Locally (Phase 05B):**
   - `docker` is not installed in the current Windows environment; container build verification will require Docker Desktop or Google Cloud Build in Phase 05B.
