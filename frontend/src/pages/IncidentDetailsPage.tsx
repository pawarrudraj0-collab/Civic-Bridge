import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Building2,
  Calendar,
  Camera,
  Check,
  CheckCircle2,
  ClipboardCopy,
  Copy,
  ExternalLink,
  ListChecks,
  Mail,
  MapPin,
  Printer,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";

import { fetchReportById, fetchReportEvidenceUrl } from "../services/api";
import type {
  DeterministicVerificationStatus,
  PersistedReportDetail,
  SignedEvidenceUrlResponse,
} from "../types/civic";
import { resolveMunicipalRoute } from "../utils/civicRouting";

const VERIFICATION_DISPLAY: Record<
  DeterministicVerificationStatus,
  { label: string; style: string }
> = {
  evidence_sufficient: {
    label: "Evidence Sufficient (Human Review Pending)",
    style:
      "border-forest/40 bg-forest/10 text-forest dark:border-lime/40 dark:bg-lime/15 dark:text-lime",
  },
  needs_information: {
    label: "Needs Additional Information",
    style:
      "border-amber-700/35 bg-amber-500/10 text-amber-800 dark:border-amber-400/40 dark:text-amber-300",
  },
  unverified: {
    label: "Unverified",
    style:
      "border-red-700/35 bg-red-500/10 text-red-800 dark:border-red-400/40 dark:text-red-300",
  },
};

interface LocationState {
  initialReport?: PersistedReportDetail;
}

export function IncidentDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const stateInitialReport = (location.state as LocationState | null)
    ?.initialReport;
  const matchingInitialReport =
    stateInitialReport && stateInitialReport.id === id
      ? stateInitialReport
      : null;

  const [report, setReport] = useState<PersistedReportDetail | null>(
    matchingInitialReport,
  );
  const [isLoading, setIsLoading] = useState(!matchingInitialReport);
  const [error, setError] = useState<string | null>(null);

  const [signedEvidence, setSignedEvidence] =
    useState<SignedEvidenceUrlResponse | null>(null);
  const [isLoadingEvidence, setIsLoadingEvidence] = useState(false);
  const [evidenceError, setEvidenceError] = useState<string | null>(null);

  const [checkedSteps, setCheckedSteps] = useState<Record<number, boolean>>({});
  const [copiedNotice, setCopiedNotice] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);

  const loadDetail = useCallback(
    async (
      signal?: AbortSignal,
      shouldApply?: () => boolean,
      silent = false,
    ) => {
      if (!id) return;
      if (!silent) {
        setIsLoading(true);
      }
      setError(null);
      try {
        const detail = await fetchReportById(id, signal);
        if (shouldApply && !shouldApply()) return;
        setReport(detail);
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        if (shouldApply && !shouldApply()) return;
        if (!silent) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load incident dossier.",
          );
        }
      } finally {
        if (!shouldApply || shouldApply()) {
          setIsLoading(false);
        }
      }
    },
    [id],
  );

  useEffect(() => {
    let isActive = true;
    const controller = new AbortController();
    const hasPreloaded = Boolean(matchingInitialReport);
    if (!hasPreloaded) {
      setIsLoading(true);
    }
    setError(null);
    void loadDetail(controller.signal, () => isActive, hasPreloaded);
    return () => {
      isActive = false;
      controller.abort();
    };
  }, [loadDetail, matchingInitialReport]);

  useEffect(() => {
    if (!id) return;
    try {
      const saved = window.localStorage.getItem(`civicbridge_checklist_${id}`);
      if (saved) {
        const parsed = JSON.parse(saved) as Record<number, boolean>;
        if (parsed && typeof parsed === "object") {
          setCheckedSteps(parsed);
          return;
        }
      }
    } catch {
      // Ignore malformed localStorage entries
    }
    setCheckedSteps({});
  }, [id]);

  const handleLoadEvidence = async () => {
    if (!id) return;
    setIsLoadingEvidence(true);
    setEvidenceError(null);
    try {
      const res = await fetchReportEvidenceUrl(id);
      setSignedEvidence(res);
    } catch (err) {
      setEvidenceError(
        err instanceof Error
          ? err.message
          : "Unable to generate signed evidence URL.",
      );
    } finally {
      setIsLoadingEvidence(false);
    }
  };

  if (isLoading) {
    return (
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-12 sm:px-6 lg:px-8">
        <div className="h-4 w-48 animate-pulse rounded bg-surface-alt" />
        <div className="h-8 w-2/3 animate-pulse rounded bg-surface-alt" />
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="h-64 animate-pulse rounded-editorial bg-surface lg:col-span-7" />
          <div className="h-64 animate-pulse rounded-editorial bg-surface lg:col-span-5" />
        </div>
      </div>
    );
  }

  if (error || !report) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center sm:px-6">
        <AlertCircle
          className="mx-auto h-8 w-8 text-red-600 dark:text-red-400"
          aria-hidden="true"
        />
        <h1 className="mt-3 text-2xl font-semibold text-ink">
          Unable to load incident dossier
        </h1>
        <p className="mt-2 text-sm text-muted-ink">
          {error ?? "The requested report could not be found."}
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <button
            type="button"
            onClick={() => void loadDetail()}
            className="inline-flex items-center gap-1.5 rounded-editorial border border-hairline bg-surface px-4 py-2 text-sm font-medium text-ink hover:bg-surface-alt"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Retry
          </button>
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-2 rounded-editorial bg-accent px-4 py-2 text-sm font-medium"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  const ver = report.latest_verification;
  const ai = report.ai_extraction;
  const actionSteps = ai.recommended_next_steps ?? [];
  const isChecklistUnlocked =
    report.verification_status === "evidence_sufficient";
  const completedChecklistCount = actionSteps.filter(
    (_, idx) => Boolean(checkedSteps[idx]),
  ).length;
  const isHighHazard =
    report.severity.toLowerCase() === "high" ||
    report.severity.toLowerCase() === "critical";
  const duplicateCandidates = ver?.duplicate_candidates ?? [];
  const hasDuplicateAlert =
    duplicateCandidates.length > 0 ||
    Boolean(ver?.failed_checks.includes("duplicate_candidate_check"));
  const municipalRoute = resolveMunicipalRoute(
    report.category,
    report.city,
    report.locality,
    report.state,
  );

  const toggleStep = (idx: number) => {
    setCheckedSteps((prev) => {
      const next = { ...prev, [idx]: !prev[idx] };
      try {
        window.localStorage.setItem(
          `civicbridge_checklist_${report.id}`,
          JSON.stringify(next),
        );
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
  };

  const buildEscalationNotice = (): string => {
    const locationParts = [report.locality, report.city, report.state]
      .filter(Boolean)
      .join(", ");
    const facts =
      (ai.user_provided_facts ?? []).length > 0
        ? ai.user_provided_facts!.map((f) => `- ${f}`).join("\n")
        : "- None recorded";
    const visual =
      (ai.visual_observations ?? []).length > 0
        ? ai.visual_observations!.map((v) => `- ${v}`).join("\n")
        : "- None recorded";
    const steps =
      actionSteps.length > 0
        ? actionSteps
            .map((s, i) => `${i + 1}. [${checkedSteps[i] ? "x" : " "}] ${s}`)
            .join("\n")
        : "1. [ ] Conduct ward-level site inspection";

    return [
      "CIVIC ESCALATION NOTICE (CITIZEN DOSSIER)",
      `Reference ID: ${report.report_reference}`,
      `Title: ${report.title}`,
      `Category: ${report.category.replace("_", " ")} | Severity: ${report.severity}`,
      `Location: ${locationParts || "Not specified"}`,
      `Observation Date: ${report.observed_at ?? "Not provided"}`,
      `Submitted At: ${new Date(report.created_at).toISOString()}`,
      `Deterministic Verification Status: ${report.verification_status} (${ver?.overall_result ?? "Pending"})`,
      `Routed Authority: ${municipalRoute.authorityName} — ${municipalRoute.departmentName}`,
      "",
      "Citizen-Reported Description:",
      report.description,
      "",
      "User-Provided Facts:",
      facts,
      "",
      "AI Visual Observations:",
      visual,
      "",
      `Recommended Field & Escalation Checklist (${completedChecklistCount}/${actionSteps.length} completed):`,
      steps,
      "",
      "DISCLAIMER: CivicBridge is an independent civic intelligence tool. This notice summarizes citizen-submitted data and deterministic completeness checks; it is NOT an official municipal filing or government confirmation.",
    ].join("\n");
  };

  const handleCopyEscalationNotice = async () => {
    setCopyError(null);
    try {
      await navigator.clipboard.writeText(buildEscalationNotice());
      setCopiedNotice(true);
      window.setTimeout(() => setCopiedNotice(false), 2500);
    } catch {
      setCopyError(
        "Clipboard access was blocked by the browser. Please allow clipboard permissions to copy.",
      );
    }
  };

  const mailtoSubject = `[CivicBridge ${report.report_reference}] ${report.title}`;
  const mailtoHref = `mailto:${municipalRoute.publicEmail ?? ""}?subject=${encodeURIComponent(mailtoSubject)}&body=${encodeURIComponent(buildEscalationNotice())}`;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 lg:py-12">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-1.5 text-sm text-muted-ink hover:text-ink"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Persisted Reports
        </Link>

        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-1.5 rounded-editorial border border-hairline bg-surface px-3.5 py-1.5 text-xs font-medium text-ink transition-colors hover:bg-surface-alt"
        >
          <Printer className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
          Print / Save Dossier PDF
        </button>
      </div>

      {/* Header */}
      <div className="mt-6 flex flex-col justify-between gap-4 border-b border-hairline pb-6 sm:flex-row sm:items-start">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="font-mono text-sm font-semibold text-accent">
              {report.report_reference}
            </span>
            <span className="text-muted-ink">·</span>
            <span className="font-mono text-xs uppercase tracking-wider text-muted-ink">
              {report.category.replace("_", " ")} · Severity: {report.severity}
            </span>
          </div>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            {report.title}
          </h1>
        </div>

        <div className="flex shrink-0 flex-col items-start gap-1.5 sm:items-end">
          <span
            className={`inline-flex items-center rounded-editorial border px-2.5 py-0.5 font-mono text-xs font-medium ${VERIFICATION_DISPLAY[report.verification_status].style}`}
          >
            {VERIFICATION_DISPLAY[report.verification_status].label}
          </span>
          <span className="font-mono text-xs text-muted-ink">
            Lifecycle Status: {report.status}
          </span>
        </div>
      </div>

      {/* Explicit Civic Alerts: Public Hazard & Duplicate / Cluster */}
      {(isHighHazard || hasDuplicateAlert) && (
        <div className="mt-6 space-y-3">
          {isHighHazard && (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-editorial border border-red-700/40 bg-red-500/10 p-4 text-xs dark:border-red-400/40"
            >
              <AlertTriangle
                className="mt-0.5 h-4 w-4 shrink-0 text-red-700 dark:text-red-400"
                aria-hidden="true"
              />
              <div>
                <p className="font-mono text-xs font-semibold uppercase tracking-wider text-red-800 dark:text-red-300">
                  PUBLIC HAZARD ALERT · Severity: {report.severity.toUpperCase()}
                </p>
                <p className="mt-1 leading-relaxed text-ink">
                  This dossier is flagged as a high-severity {report.incident_type}{" "}
                  hazard
                  {report.locality || report.city
                    ? ` near ${[report.locality, report.city].filter(Boolean).join(", ")}`
                    : ""}
                  . Prioritize human triage and on-site safety precautions;
                  verification reflects completeness, not official confirmation.
                </p>
              </div>
            </div>
          )}

          {hasDuplicateAlert && (
            <div
              role="status"
              aria-live="polite"
              className="flex items-start gap-3 rounded-editorial border border-amber-700/40 bg-amber-500/10 p-4 text-xs dark:border-amber-400/40"
            >
              <Copy
                className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300"
                aria-hidden="true"
              />
              <div className="min-w-0 flex-1">
                <p className="font-mono text-xs font-semibold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                  DUPLICATE / CLUSTER ALERT · Human Review Required
                </p>
                {duplicateCandidates.length > 0 ? (
                  <ul className="mt-2 space-y-1.5 text-ink">
                    {duplicateCandidates.map((cand) => (
                      <li key={cand.reference_code}>
                        <span className="font-mono font-semibold text-accent">
                          {cand.reference_code}
                        </span>{" "}
                        — {cand.title} (
                        {cand.similarity_reasons.join("; ")})
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-1 text-muted-ink">
                    Duplicate candidate check flagged potential overlap; review
                    related ward reports before escalation.
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Four-Layer Epistemic Separation Banner */}
      <section
        aria-label="Verification and authority status summary"
        className="mt-6 grid gap-px border border-hairline bg-[var(--cb-border)] sm:grid-cols-2 lg:grid-cols-4"
      >
        <div className="bg-surface p-4">
          <p className="font-mono text-[11px] uppercase tracking-wider text-muted-ink">
            1. AI Interpretation
          </p>
          <p className="mt-1 text-xs font-medium text-ink">
            Gemini structured extraction ({report.incident_type})
          </p>
        </div>
        <div className="bg-surface p-4">
          <p className="font-mono text-[11px] uppercase tracking-wider text-muted-ink">
            2. Deterministic Validation
          </p>
          <p className="mt-1 text-xs font-medium text-ink">
            {ver ? ver.verification_status : report.verification_status}
          </p>
        </div>
        <div className="bg-surface p-4">
          <p className="font-mono text-[11px] uppercase tracking-wider text-muted-ink">
            3. Human Review Status
          </p>
          <p className="mt-1 text-xs font-medium text-ink">
            {ver?.human_review_required !== false
              ? "Required — Pending Human Review"
              : "Reviewed"}
          </p>
        </div>
        <div className="bg-surface p-4">
          <p className="font-mono text-[11px] uppercase tracking-wider text-muted-ink">
            4. Official Government Confirmation
          </p>
          <p className="mt-1 text-xs font-medium text-muted-ink">
            None (not submitted to or confirmed by authorities)
          </p>
        </div>
      </section>

      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          {/* Core Details */}
          <section className="rounded-editorial border border-hairline bg-surface p-6">
            <h2 className="font-mono text-xs uppercase tracking-wider text-muted-ink">
              Incident Details
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-ink sm:text-base">
              {report.description}
            </p>

            <div className="mt-5 grid gap-4 border-t border-hairline pt-4 text-sm sm:grid-cols-2">
              <div className="flex items-start gap-2.5">
                <MapPin
                  className="mt-0.5 h-4 w-4 shrink-0 text-accent"
                  aria-hidden="true"
                />
                <div>
                  <p className="font-mono text-[11px] uppercase tracking-wider text-muted-ink">
                    Location
                  </p>
                  <p className="mt-0.5 font-medium text-ink">
                    {report.locality ?? "Locality not provided"}
                  </p>
                  <p className="text-xs text-muted-ink">
                    {[report.city, report.state].filter(Boolean).join(", ") ||
                      "City/State not provided"}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Calendar
                  className="mt-0.5 h-4 w-4 shrink-0 text-accent"
                  aria-hidden="true"
                />
                <div>
                  <p className="font-mono text-[11px] uppercase tracking-wider text-muted-ink">
                    Dates
                  </p>
                  <p className="mt-0.5 font-mono text-xs font-medium text-ink">
                    Observed: {report.observed_at ?? "Not provided"}
                  </p>
                  <p className="text-xs text-muted-ink">
                    Submitted:{" "}
                    {new Date(report.created_at).toLocaleString("en-IN")}
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* 1. AI-Generated Interpretations */}
          <section className="rounded-editorial border border-hairline bg-surface p-6">
            <h2 className="font-mono text-xs uppercase tracking-wider text-muted-ink">
              1. AI-Generated Interpretations (Unverified)
            </h2>

            {ai.suggested_department && (
              <div className="mt-3 flex items-start gap-2.5 rounded-editorial border border-hairline bg-canvas p-3.5 text-xs">
                <Building2
                  className="mt-0.5 h-4 w-4 shrink-0 text-accent"
                  aria-hidden="true"
                />
                <div>
                  <p className="font-semibold text-ink">
                    Suggested Department: {ai.suggested_department.name} (
                    {ai.suggested_department.confirmed
                      ? "Confirmed"
                      : "Unconfirmed"}
                    )
                  </p>
                  <p className="mt-0.5 text-muted-ink">
                    {ai.suggested_department.reason}
                  </p>
                </div>
              </div>
            )}

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-wider text-muted-ink">
                  User-Provided Facts
                </p>
                <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-ink">
                  {(ai.user_provided_facts ?? []).length > 0 ? (
                    ai.user_provided_facts!.map((f, i) => <li key={i}>{f}</li>)
                  ) : (
                    <li className="text-muted-ink">None recorded</li>
                  )}
                </ul>
              </div>
              <div>
                <p className="font-mono text-[11px] uppercase tracking-wider text-muted-ink">
                  Visual Observations (AI)
                </p>
                <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-ink">
                  {(ai.visual_observations ?? []).length > 0 ? (
                    ai.visual_observations!.map((v, i) => <li key={i}>{v}</li>)
                  ) : (
                    <li className="text-muted-ink">None recorded</li>
                  )}
                </ul>
              </div>
            </div>
          </section>

          {/* 2. Deterministic Validation Results */}
          {ver && (
            <section className="rounded-editorial border border-hairline bg-surface p-6">
              <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-accent">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                2. Deterministic Validation Results
              </div>
              <p className="mt-2 text-sm font-medium text-ink">
                {ver.overall_result}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-muted-ink">
                {ver.explanation}
              </p>

              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div className="rounded-editorial border border-hairline bg-canvas p-3.5">
                  <p className="font-mono text-[11px] uppercase tracking-wider text-muted-ink">
                    Passed Checks ({ver.passed_checks.length})
                  </p>
                  <ul className="mt-2 space-y-1 text-xs text-ink">
                    {ver.passed_checks.map((c) => (
                      <li key={c} className="flex items-center gap-1.5">
                        <CheckCircle2
                          className="h-3.5 w-3.5 text-accent"
                          aria-hidden="true"
                        />
                        {c}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-editorial border border-hairline bg-canvas p-3.5">
                  <p className="font-mono text-[11px] uppercase tracking-wider text-muted-ink">
                    Failed Checks ({ver.failed_checks.length})
                  </p>
                  {ver.failed_checks.length === 0 ? (
                    <p className="mt-2 text-xs text-muted-ink">None</p>
                  ) : (
                    <ul className="mt-2 space-y-1 text-xs text-ink">
                      {ver.failed_checks.map((c) => (
                        <li key={c} className="flex items-center gap-1.5">
                          <XCircle
                            className="h-3.5 w-3.5 text-red-600 dark:text-red-400"
                            aria-hidden="true"
                          />
                          {c}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              {ver.missing_information.length > 0 && (
                <div className="mt-4 rounded-editorial border border-amber-700/35 bg-amber-500/10 p-3.5 text-xs dark:border-amber-400/40">
                  <p className="font-semibold text-ink">Missing Information</p>
                  <ul className="mt-1 list-disc pl-4 text-muted-ink">
                    {ver.missing_information.map((m, i) => (
                      <li key={i}>{m}</li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          )}

          {/* 3. Verified Action Checklist & Escalation Notice */}
          <section className="rounded-editorial border border-hairline bg-surface p-6">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-hairline pb-4">
              <div>
                <div className="flex flex-wrap items-center gap-2 font-mono text-xs uppercase tracking-wider text-accent">
                  <ListChecks className="h-4 w-4" aria-hidden="true" />
                  Recommended Field &amp; Escalation Checklist
                  {actionSteps.length > 0 && (
                    <span className="rounded-editorial border border-hairline bg-canvas px-2 py-0.5 text-[11px] text-ink">
                      {completedChecklistCount} / {actionSteps.length} completed
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-muted-ink">
                  {isChecklistUnlocked
                    ? "Verification checks passed — checklist unlocked for human review and citizen escalation."
                    : "Checklist is gated for review until missing or conflicting evidence is resolved."}
                </p>
              </div>

              <button
                type="button"
                onClick={() => void handleCopyEscalationNotice()}
                aria-label="Copy Civic Escalation Notice to clipboard"
                className="inline-flex shrink-0 items-center gap-1.5 rounded-editorial bg-accent px-3.5 py-2 text-xs font-medium transition-opacity hover:opacity-90"
              >
                {copiedNotice ? (
                  <>
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    Copied Escalation Notice
                  </>
                ) : (
                  <>
                    <ClipboardCopy className="h-3.5 w-3.5" aria-hidden="true" />
                    Copy Civic Escalation Notice
                  </>
                )}
              </button>
            </div>

            <p className="mt-3 text-[11px] text-muted-ink">
              Use &ldquo;Copy Civic Escalation Notice&rdquo; to paste this
              verified dossier (including your checked checklist items) directly
              into the official municipal portal complaint box or attach it to
              an email.
            </p>

            {copyError && (
              <p role="alert" className="mt-3 text-xs text-red-700 dark:text-red-400">
                {copyError}
              </p>
            )}

            {actionSteps.length === 0 ? (
              <p className="mt-4 text-xs text-muted-ink">
                No recommended next steps were extracted for this dossier.
              </p>
            ) : (
              <ul className="mt-4 space-y-2.5">
                {actionSteps.map((step, idx) => {
                  const checked = Boolean(checkedSteps[idx]);
                  return (
                    <li key={`action-${idx}`}>
                      <label
                        className={`flex cursor-pointer items-start gap-3 rounded-editorial border border-hairline bg-canvas p-3 text-xs transition-colors hover:bg-surface-alt ${
                          !isChecklistUnlocked ? "opacity-75" : ""
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleStep(idx)}
                          className="mt-0.5 h-4 w-4 rounded-editorial border-hairline accent-[var(--cb-accent)]"
                        />
                        <span
                          className={
                            checked
                              ? "text-muted-ink line-through"
                              : "text-ink"
                          }
                        >
                          {step}
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            )}

            <p className="mt-4 border-t border-hairline pt-3 text-[11px] leading-relaxed text-muted-ink">
              CivicBridge is an independent intelligence tool, not an official
              municipal filing portal. Any copied notice is for citizen or
              reviewer follow-up only.
            </p>
          </section>

          {/* 4. Smart Municipal Routing & Assisted Dispatch */}
          <section className="rounded-editorial border border-hairline bg-surface p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline pb-3">
              <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-accent">
                <Building2 className="h-4 w-4" aria-hidden="true" />
                Municipal Routing &amp; Assisted Dispatch
              </div>
              <span className="font-mono text-[11px] text-muted-ink">
                {isChecklistUnlocked ? "Ready for citizen dispatch" : "Gated until verified"}
              </span>
            </div>

            <dl className="mt-4 space-y-2 text-xs">
              <div>
                <dt className="font-mono text-[11px] uppercase tracking-wider text-muted-ink">
                  Matched Authority
                </dt>
                <dd className="mt-0.5 text-sm font-semibold text-ink">
                  {municipalRoute.authorityName}
                </dd>
              </div>
              <div>
                <dt className="font-mono text-[11px] uppercase tracking-wider text-muted-ink">
                  Responsible Department
                </dt>
                <dd className="mt-0.5 font-medium text-ink">
                  {municipalRoute.departmentName}
                </dd>
              </div>
              {municipalRoute.publicHelpline && (
                <div>
                  <dt className="font-mono text-[11px] uppercase tracking-wider text-muted-ink">
                    Public Helpline
                  </dt>
                  <dd className="mt-0.5 font-mono text-ink">
                    {municipalRoute.publicHelpline}
                  </dd>
                </div>
              )}
              <div>
                <dt className="font-mono text-[11px] uppercase tracking-wider text-muted-ink">
                  Official Grievance Portal
                </dt>
                <dd className="mt-0.5 text-ink">{municipalRoute.portalName}</dd>
              </div>
            </dl>

            <p className="mt-3 text-xs text-muted-ink">
              {municipalRoute.coverageNote}
            </p>

            {!isChecklistUnlocked && (
              <p className="mt-3 rounded-editorial border border-amber-700/35 bg-amber-500/10 p-3 text-xs text-amber-800 dark:border-amber-400/40 dark:text-amber-300">
                Assisted dispatch is unlocked only after deterministic
                verification reaches <code>evidence_sufficient</code>.
              </p>
            )}

            <div className="mt-4 flex flex-wrap gap-3 print:hidden">
              {isChecklistUnlocked ? (
                <>
                  <a
                    href={mailtoHref}
                    className="inline-flex items-center gap-1.5 rounded-editorial bg-accent px-4 py-2 text-xs font-medium transition-opacity hover:opacity-90"
                  >
                    <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                    Prepare Email Dispatch
                  </a>
                  <a
                    href={municipalRoute.portalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-editorial border border-hairline bg-canvas px-4 py-2 text-xs font-medium text-ink transition-colors hover:bg-surface-alt"
                  >
                    Open Official Portal
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    disabled
                    className="inline-flex cursor-not-allowed items-center gap-1.5 rounded-editorial bg-accent px-4 py-2 text-xs font-medium opacity-50"
                  >
                    <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                    Prepare Email Dispatch
                  </button>
                  <button
                    type="button"
                    disabled
                    className="inline-flex cursor-not-allowed items-center gap-1.5 rounded-editorial border border-hairline bg-canvas px-4 py-2 text-xs font-medium text-ink opacity-50"
                  >
                    Open Official Portal
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </>
              )}
            </div>
          </section>
        </div>

        {/* Right Column: Private Evidence & Activity Timeline */}
        <div className="space-y-6 lg:col-span-5">
          <section className="rounded-editorial border border-hairline bg-surface p-6">
            <h2 className="font-mono text-xs uppercase tracking-wider text-muted-ink">
              Private Evidence Storage
            </h2>
            {report.evidence.length === 0 ? (
              <div className="mt-3 flex flex-col items-center justify-center rounded-editorial border border-dashed border-hairline bg-canvas px-4 py-8 text-center">
                <Camera
                  className="h-6 w-6 text-muted-ink"
                  aria-hidden="true"
                />
                <p className="mt-2 text-xs text-muted-ink">
                  No photograph was attached to this report.
                </p>
              </div>
            ) : (
              <div className="mt-3 space-y-3">
                {report.evidence.map((ev) => (
                  <div
                    key={ev.id}
                    className="rounded-editorial border border-hairline bg-canvas p-3.5 text-xs"
                  >
                    <p className="font-mono font-medium text-ink">
                      {ev.original_filename}
                    </p>
                    <p className="mt-1 font-mono text-muted-ink">
                      {ev.mime_type} · {(ev.file_size / 1024).toFixed(1)} KB
                    </p>
                  </div>
                ))}

                {!signedEvidence ? (
                  <button
                    type="button"
                    onClick={() => void handleLoadEvidence()}
                    disabled={isLoadingEvidence}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-editorial border border-hairline bg-canvas px-4 py-2 text-xs font-medium text-ink hover:bg-surface-alt disabled:opacity-60"
                  >
                    {isLoadingEvidence
                      ? "Generating Short-Lived Signed URL..."
                      : "Load Private Evidence Preview"}
                  </button>
                ) : (
                  <div className="space-y-2">
                    <img
                      src={signedEvidence.signed_url}
                      alt={signedEvidence.original_filename}
                      className="h-56 w-full rounded-editorial border border-hairline object-cover"
                    />
                    <div className="flex items-center justify-between text-[11px] text-muted-ink">
                      <span>
                        Signed URL (expires in{" "}
                        {signedEvidence.expires_in_seconds}s)
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleLoadEvidence()}
                        className="text-accent hover:underline"
                      >
                        Refresh URL
                      </button>
                    </div>
                  </div>
                )}

                {evidenceError && (
                  <p className="text-xs text-red-700 dark:text-red-400">
                    {evidenceError}
                  </p>
                )}
              </div>
            )}
          </section>

          <section className="rounded-editorial border border-hairline bg-surface p-6">
            <h2 className="font-mono text-xs uppercase tracking-wider text-muted-ink">
              Activity Timeline
            </h2>
            {report.activity.length === 0 ? (
              <p className="mt-3 text-xs text-muted-ink">
                No activity events recorded.
              </p>
            ) : (
              <ol className="mt-4 space-y-4 border-l border-hairline pl-4">
                {report.activity.map((event) => (
                  <li key={event.id} className="relative">
                    <span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full bg-accent" />
                    <p className="font-mono text-[11px] text-muted-ink">
                      {new Date(event.created_at).toLocaleString("en-IN")} ·{" "}
                      {event.activity_type}
                    </p>
                    <p className="mt-0.5 text-sm text-ink">
                      {event.description}
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </section>

          <div className="flex items-start gap-2.5 rounded-editorial border border-hairline bg-surface-alt p-4 text-xs text-muted-ink">
            <ShieldAlert
              className="mt-0.5 h-4 w-4 shrink-0 text-accent"
              aria-hidden="true"
            />
            <p>
              CivicBridge records citizen observations for structured triage.
              Records shown here have not been officially verified by a
              municipal authority.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
