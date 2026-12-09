import { ArrowRight, ArrowUpRight, CheckCircle2, FileSearch, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { DemoNoticeBanner } from "../components/DemoNoticeBanner";
import { StatusBadge } from "../components/StatusBadge";
import { CATEGORY_LABELS, CIVIC_CATEGORIES, DEMO_REPORTS } from "../data/demoReports";
import { fetchReports } from "../services/api";
import type {
  DeterministicVerificationStatus,
  PaginatedReportsResponse,
} from "../types/civic";

const LIVE_STATUS_STYLE: Record<DeterministicVerificationStatus, string> = {
  evidence_sufficient:
    "border-forest/40 bg-forest/10 text-forest dark:border-lime/40 dark:bg-lime/15 dark:text-lime",
  needs_information:
    "border-amber-700/35 bg-amber-500/10 text-amber-800 dark:border-amber-400/40 dark:text-amber-300",
  unverified:
    "border-red-700/35 bg-red-500/10 text-red-800 dark:border-red-400/40 dark:text-red-300",
};

const LIVE_STATUS_LABEL: Record<DeterministicVerificationStatus, string> = {
  evidence_sufficient: "Evidence Sufficient",
  needs_information: "Needs Information",
  unverified: "Unverified",
};

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Unstructured Citizen Report",
    detail:
      "A resident submits a plain-language description, locality details, observation date, and an optional field photograph.",
  },
  {
    step: "02",
    title: "Gemini Structured Extraction",
    detail:
      "Multimodal Gemini parsing extracts issue category, affected civic asset, user-provided facts, visual observations, and candidate department.",
  },
  {
    step: "03",
    title: "Deterministic Verification",
    detail:
      "A rule-based Python engine audits completeness, checks date/location consistency, and scans for duplicate candidates before escalation.",
  },
  {
    step: "04",
    title: "Actionable Civic Record",
    detail:
      "Verified reports surface with clear next steps and audit trails; incomplete submissions specify exactly what evidence is still needed.",
  },
];

export function LandingPage() {
  const recentDemoReports = DEMO_REPORTS.slice(0, 3);
  const [liveReports, setLiveReports] =
    useState<PaginatedReportsResponse | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetchReports({ page: 1, pageSize: 3 }, controller.signal)
      .then((res) => setLiveReports(res))
      .catch(() => {
        // Fall back gracefully to illustrative samples if backend/DB is unavailable
      });
    return () => controller.abort();
  }, []);

  const hasLiveReports = Boolean(liveReports && liveReports.items.length > 0);

  return (
    <div>
      {/* Asymmetric Editorial Hero */}
      <section className="border-b border-hairline">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 lg:grid-cols-12 lg:gap-12 lg:px-8 lg:py-20">
          <div className="flex flex-col justify-between lg:col-span-7">
            <div>
              <p className="font-mono text-xs uppercase tracking-widest text-accent">
                Civic Intelligence Platform · India
              </p>
              <h1 className="mt-4 text-4xl font-semibold tracking-tight text-ink sm:text-5xl lg:text-[3.25rem] lg:leading-[1.08]">
                From civic chaos to verified action.
              </h1>
              <p className="mt-5 max-w-2xl text-base leading-relaxed text-muted-ink sm:text-lg">
                CivicBridge turns fragmented citizen complaints and field
                photographs into structured, evidence-assessed civic records.
                Every submission separates AI-assisted extraction from
                deterministic verification so municipal teams see what is
                confirmed—and what is still missing.
              </p>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                to="/report"
                className="inline-flex items-center gap-2 rounded-editorial bg-accent px-5 py-3 text-sm font-medium transition-opacity hover:opacity-90"
              >
                Report an Issue
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-2 rounded-editorial border border-hairline bg-surface px-5 py-3 text-sm font-medium text-ink transition-colors hover:bg-surface-alt"
              >
                View Intelligence Dashboard
              </Link>
              <Link
                to="/about"
                className="px-3 py-2 text-sm text-muted-ink underline-offset-4 hover:text-ink hover:underline"
              >
                How verification works
              </Link>
            </div>
          </div>

          {/* Right Column: Editorial Dossier Specimen */}
          <aside
            aria-label="Illustrative dossier structure"
            className="rounded-editorial border border-hairline bg-surface p-6 lg:col-span-5"
          >
            <div className="flex items-center justify-between border-b border-hairline pb-3">
              <span className="font-mono text-xs uppercase tracking-wider text-muted-ink">
                Specimen Dossier · Illustrative
              </span>
              <StatusBadge status="verified" />
            </div>

            <div className="mt-4 space-y-4 text-sm">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-wider text-muted-ink">
                  Raw Citizen Input
                </p>
                <p className="mt-1 border-l-2 border-accent pl-3 text-ink">
                  “Two concrete slabs covering the roadside stormwater drain
                  caved in opposite Metro Pillar 42, Indiranagar 100 Ft Rd.”
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 border-t border-hairline pt-3">
                <div>
                  <p className="font-mono text-[11px] uppercase tracking-wider text-muted-ink">
                    Category
                  </p>
                  <p className="mt-0.5 font-medium text-ink">Water &amp; Drainage</p>
                </div>
                <div>
                  <p className="font-mono text-[11px] uppercase tracking-wider text-muted-ink">
                    Completeness
                  </p>
                  <p className="mt-0.5 font-mono font-medium text-accent">
                    92 / 100
                  </p>
                </div>
              </div>

              <div className="border-t border-hairline pt-3">
                <p className="font-mono text-[11px] uppercase tracking-wider text-muted-ink">
                  Deterministic Checks
                </p>
                <ul className="mt-1.5 space-y-1 text-xs text-muted-ink">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                    Landmark &amp; corridor cross-checked
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                    Daylight photographic evidence attached
                  </li>
                </ul>
              </div>
            </div>
          </aside>
        </div>
      </section>

      {/* How It Works */}
      <section className="border-b border-hairline py-14 sm:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="font-mono text-xs uppercase tracking-widest text-accent">
              Pipeline Architecture
            </p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
              How CivicBridge processes a field report
            </h2>
          </div>

          <div className="mt-10 grid gap-px border border-hairline bg-[var(--cb-border)] sm:grid-cols-2 lg:grid-cols-4">
            {WORKFLOW_STEPS.map((item) => (
              <div key={item.step} className="bg-surface p-6">
                <span className="font-mono text-xs font-medium text-accent">
                  {item.step}
                </span>
                <h3 className="mt-3 text-base font-semibold text-ink">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-ink">
                  {item.detail}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* AI Extraction vs Deterministic Verification */}
      <section className="border-b border-hairline bg-surface/50 py-14 sm:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-10 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <p className="font-mono text-xs uppercase tracking-widest text-accent">
                Separation of Concerns
              </p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
                Why extraction and verification are never the same step
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-muted-ink">
                Language models are strong at structuring messy descriptions,
                but they must not be the final judge of whether a civic report
                is complete or trustworthy.
              </p>
            </div>

            <div className="grid gap-6 sm:grid-cols-2 lg:col-span-8">
              <div className="rounded-editorial border border-hairline bg-surface p-6">
                <div className="flex items-center gap-2.5 text-ink">
                  <FileSearch className="h-4 w-4 text-accent" aria-hidden="true" />
                  <h3 className="font-semibold">
                    1. Gemini Extraction (Probabilistic)
                  </h3>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-muted-ink">
                  Reads citizen prose and photographs to propose structured
                  fields: issue category, affected public asset, nearby
                  landmarks, severity estimate, and candidate municipal
                  department.
                </p>
                <p className="mt-4 font-mono text-xs text-muted-ink">
                  Status: Active · Multimodal structured extraction
                </p>
              </div>

              <div className="rounded-editorial border border-hairline bg-surface p-6">
                <div className="flex items-center gap-2.5 text-ink">
                  <ShieldCheck className="h-4 w-4 text-accent" aria-hidden="true" />
                  <h3 className="font-semibold">
                    2. Deterministic Verification (Rule-Based)
                  </h3>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-muted-ink">
                  Independently audits extracted fields against explicit rules:
                  presence of photo evidence, valid observation dates, locality
                  specificity, and internal consistency—listing exact missing
                  information.
                </p>
                <p className="mt-4 font-mono text-xs text-muted-ink">
                  Status: Active · Rule-based completeness &amp; consistency engine
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Supported Civic Categories */}
      <section className="border-b border-hairline py-14 sm:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="font-mono text-xs uppercase tracking-widest text-accent">
                Taxonomy
              </p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
                Supported civic categories
              </h2>
            </div>
            <Link
              to="/report"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-accent hover:underline"
            >
              Submit under any category
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {CIVIC_CATEGORIES.map((category) => (
              <div
                key={category.id}
                className="rounded-editorial border border-hairline bg-surface p-5"
              >
                <h3 className="font-semibold text-ink">{category.label}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-ink">
                  {category.description}
                </p>
                <p className="mt-3 border-t border-hairline pt-2.5 font-mono text-xs text-muted-ink">
                  e.g. {category.exampleIssues}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Recent Reports (Live DB when populated, Illustrative Samples otherwise) */}
      <section className="py-14 sm:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="font-mono text-xs uppercase tracking-widest text-accent">
                Recent Dossiers
              </p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
                {hasLiveReports
                  ? `Live persisted reports (${liveReports?.total ?? 0})`
                  : "Sample structured reports"}
              </h2>
            </div>
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-accent hover:underline"
            >
              Open full intelligence dashboard
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          {hasLiveReports && liveReports ? (
            <div className="mt-6 divide-y divide-[var(--cb-border)] rounded-editorial border border-hairline bg-surface">
              {liveReports.items.map((report) => (
                <Link
                  key={report.id}
                  to={`/reports/${report.id}`}
                  className="flex flex-col justify-between gap-4 p-5 transition-colors hover:bg-surface-alt/70 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-mono text-xs font-medium text-accent">
                        {report.report_reference}
                      </span>
                      <span className="text-muted-ink">·</span>
                      <span className="font-mono text-xs uppercase text-muted-ink">
                        {report.category.replace("_", " ")}
                      </span>
                    </div>
                    <h3 className="mt-1.5 font-medium text-ink">
                      {report.title}
                    </h3>
                    <p className="mt-1 text-sm text-muted-ink">
                      {[report.locality, report.city, report.state]
                        .filter(Boolean)
                        .join(", ") || "Location not specified"}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-4">
                    <span
                      className={`inline-flex items-center rounded-editorial border px-2.5 py-0.5 font-mono text-xs ${LIVE_STATUS_STYLE[report.verification_status]}`}
                    >
                      {LIVE_STATUS_LABEL[report.verification_status]}
                    </span>
                    <ArrowRight
                      className="h-4 w-4 text-muted-ink"
                      aria-hidden="true"
                    />
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <>
              <div className="mt-6">
                <DemoNoticeBanner
                  title="Illustrative Samples"
                  message="No persisted reports yet. The records below are illustrative examples; submit a report to see live records here and on the Intelligence Dashboard."
                />
              </div>

              <div className="mt-6 divide-y divide-[var(--cb-border)] rounded-editorial border border-hairline bg-surface">
                {recentDemoReports.map((report) => (
                  <Link
                    key={report.id}
                    to="/dashboard"
                    className="flex flex-col justify-between gap-4 p-5 transition-colors hover:bg-surface-alt/70 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="rounded-editorial border border-hairline bg-canvas px-2 py-0.5 font-mono text-[11px] uppercase tracking-wider text-muted-ink">
                          Illustrative Sample
                        </span>
                        <span className="font-mono text-xs text-muted-ink">
                          {report.referenceCode}
                        </span>
                        <span className="text-muted-ink">·</span>
                        <span className="font-mono text-xs text-accent">
                          {CATEGORY_LABELS[report.category]}
                        </span>
                      </div>
                      <h3 className="mt-1.5 font-medium text-ink">
                        {report.title}
                      </h3>
                      <p className="mt-1 text-sm text-muted-ink">
                        {report.location.locality}, {report.location.city},{" "}
                        {report.location.state}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-4">
                      <StatusBadge status={report.verification.status} />
                      <ArrowRight
                        className="h-4 w-4 text-muted-ink"
                        aria-hidden="true"
                      />
                    </div>
                  </Link>
                ))}
              </div>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
