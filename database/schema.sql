-- CivicBridge Supabase PostgreSQL Schema (Phase 04)
--
-- Apply this script in the Supabase SQL Editor or via Supabase CLI migrations.
-- All tables enable Row Level Security (RLS) with no unrestricted anonymous access;
-- the FastAPI backend acts as the trusted application boundary using the
-- server-side service-role credential.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Core civic reports table
CREATE TABLE IF NOT EXISTS public.reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    report_reference TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL CHECK (char_length(title) BETWEEN 1 AND 200),
    description TEXT NOT NULL CHECK (char_length(description) BETWEEN 1 AND 4000),
    category TEXT NOT NULL CHECK (
        category IN (
            'roads',
            'sanitation',
            'water',
            'electricity',
            'public_safety',
            'public_infrastructure',
            'other'
        )
    ),
    severity TEXT NOT NULL CHECK (severity IN ('low', 'medium', 'high', 'unknown')),
    incident_type TEXT NOT NULL DEFAULT 'unspecified',
    state TEXT,
    city TEXT,
    locality TEXT,
    observed_at DATE,
    status TEXT NOT NULL DEFAULT 'awaiting_human_review' CHECK (
        status IN (
            'draft',
            'needs_information',
            'awaiting_human_review',
            'in_review',
            'archived'
        )
    ),
    verification_status TEXT NOT NULL CHECK (
        verification_status IN ('evidence_sufficient', 'needs_information', 'unverified')
    ),
    ai_extraction JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_reports_created_at ON public.reports (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_reports_category ON public.reports (category);
CREATE INDEX IF NOT EXISTS idx_reports_status ON public.reports (status);
CREATE INDEX IF NOT EXISTS idx_reports_verification_status ON public.reports (verification_status);
CREATE INDEX IF NOT EXISTS idx_reports_location ON public.reports (state, city);

-- Automatic updated_at trigger
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_reports_updated_at ON public.reports;
CREATE TRIGGER trg_reports_updated_at
    BEFORE UPDATE ON public.reports
    FOR EACH ROW
    EXECUTE FUNCTION public.set_updated_at();

-- 2. Private evidence metadata table
CREATE TABLE IF NOT EXISTS public.evidence (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    report_id UUID NOT NULL REFERENCES public.reports (id) ON DELETE CASCADE,
    storage_path TEXT NOT NULL UNIQUE,
    original_filename TEXT NOT NULL,
    mime_type TEXT NOT NULL CHECK (mime_type IN ('image/jpeg', 'image/png', 'image/webp')),
    file_size INTEGER NOT NULL CHECK (file_size > 0 AND file_size <= 5242880),
    evidence_metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_evidence_report_id ON public.evidence (report_id);

-- 3. Append-only deterministic verification history
CREATE TABLE IF NOT EXISTS public.verification_results (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    report_id UUID NOT NULL REFERENCES public.reports (id) ON DELETE CASCADE,
    verification_status TEXT NOT NULL CHECK (
        verification_status IN ('evidence_sufficient', 'needs_information', 'unverified')
    ),
    overall_result TEXT NOT NULL,
    explanation TEXT NOT NULL,
    checks_performed JSONB NOT NULL DEFAULT '[]'::jsonb,
    passed_checks JSONB NOT NULL DEFAULT '[]'::jsonb,
    failed_checks JSONB NOT NULL DEFAULT '[]'::jsonb,
    missing_information JSONB NOT NULL DEFAULT '[]'::jsonb,
    inconsistencies JSONB NOT NULL DEFAULT '[]'::jsonb,
    warnings JSONB NOT NULL DEFAULT '[]'::jsonb,
    duplicate_candidates JSONB NOT NULL DEFAULT '[]'::jsonb,
    human_review_required BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_verification_results_report_created
    ON public.verification_results (report_id, created_at DESC);

-- 4. Report activity timeline
CREATE TABLE IF NOT EXISTS public.report_activity (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    report_id UUID NOT NULL REFERENCES public.reports (id) ON DELETE CASCADE,
    activity_type TEXT NOT NULL,
    description TEXT NOT NULL,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_report_activity_report_created
    ON public.report_activity (report_id, created_at ASC);

-- 5. Row Level Security (RLS) & Server-Side Grants
-- Enable RLS on all tables. Because no permissive anon/authenticated policies
-- are created, direct client queries using the anon key are denied by default.
-- All reads and writes go through the FastAPI backend boundary using service_role.
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.evidence ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.verification_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.report_activity ENABLE ROW LEVEL SECURITY;

GRANT USAGE ON SCHEMA public TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.reports TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.evidence TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.verification_results TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.report_activity TO service_role;

-- 6. Private Storage Bucket Setup (run in Supabase SQL Editor or Dashboard)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'civic-evidence',
    'civic-evidence',
    false,
    5242880,
    ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
    public = false,
    file_size_limit = 5242880,
    allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp'];
