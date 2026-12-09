import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock,
  Copy,
  Edit3,
  Eye,
  FileText,
  HelpCircle,
  Loader2,
  MapPin,
  RotateCcw,
  Save,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { saveReport, verifyReport } from "../services/api";
import type {
  AnalysisCategory,
  AnalysisSeverity,
  CivicAnalysisResponse,
  DeterministicVerificationResponse,
  DeterministicVerificationStatus,
  ImageConsistencyStatus,
  PersistedReportDetail,
} from "../types/civic";

const CATEGORY_DISPLAY: Record<AnalysisCategory, string> = {
  roads: "Roads",
  sanitation: "Sanitation",
  water: "Water",
  electricity: "Electricity",
  public_safety: "Public Safety",
  public_infrastructure: "Public Infrastructure",
  other: "Other",
};

const SEVERITY_STYLE: Record<AnalysisSeverity, string> = {
  low: "border-hairline bg-surface-alt text-ink",
  medium:
    "border-amber-700/35 bg-amber-500/10 text-amber-800 dark:border-amber-400/40 dark:text-amber-300",
  high: "border-red-700/35 bg-red-500/10 text-red-800 dark:border-red-400/40 dark:text-red-300",
  unknown: "border-hairline bg-surface-alt text-muted-ink",
};

const CONSISTENCY_LABEL: Record<ImageConsistencyStatus, string> = {
  consistent: "Consistent with description",
  inconsistent: "Inconsistent with description",
  unclear: "Unclear / insufficient context",
  not_applicable: "Not applicable (no image)",
};

const VERIFICATION_STATUS_DISPLAY: Record<
  DeterministicVerificationStatus,
  { label: string; style: string }
> = {
  evidence_sufficient: {
    label: "Evidence Sufficient for Human Review",
    style:
      "border-forest/40 bg-forest/10 text-forest dark:border-lime/40 dark:bg-lime/15 dark:text-lime",
  },
  needs_information: {
    label: "Needs Additional Information",
    style:
      "border-amber-700/35 bg-amber-500/10 text-amber-800 dark:border-amber-400/40 dark:text-amber-300",
  },
  unverified: {
    label: "Unverified — Conflicting or Insufficient Evidence",
    style:
      "border-red-700/35 bg-red-500/10 text-red-800 dark:border-red-400/40 dark:text-red-300",
  },
};

const CHECK_LABELS: Record<string, string> = {
  incident_category_check: "Specific incident category",
  description_completeness_check: "Description completeness",
  location_state_city_check: "State & city provided",
  location_locality_check: "Locality / ward provided",
  observation_date_check: "Observation date provided",
  image_relevance_check: "Visual evidence relevance",
  information_consistency_check: "Internal information consistency",
  duplicate_candidate_check: "Conservative duplicate candidate scan",
};

interface AnalysisResultsProps {
  result: CivicAnalysisResponse;
  observedAt?: string;
  hasImage?: boolean;
  imageFile?: File | null;
  onEditResubmit: () => void;
}

export function AnalysisResults({
  result,
  observedAt,
  hasImage = false,
  imageFile = null,
  onEditResubmit,
}: AnalysisResultsProps) {
  const [isVerifying, setIsVerifying] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [verification, setVerification] =
    useState<DeterministicVerificationResponse | null>(null);

  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedReport, setSavedReport] = useState<PersistedReportDetail | null>(
    null,
  );

  useEffect(() => {
    setVerification(null);
    setVerifyError(null);
    setSavedReport(null);
    setSaveError(null);
  }, [result]);

  const handleSaveReport = async () => {
    if (!verification || isSaving || savedReport) return;
    setIsSaving(true);
    setSaveError(null);
    try {
      const persisted = await saveReport({
        analysis: result,
        verification,
        observedAt,
        image: imageFile,
      });
      setSavedReport(persisted);
    } catch (err) {
      setSaveError(
        err instanceof Error
          ? err.message
          : "Unable to save the report right now.",
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleRunVerification = async () => {
    setIsVerifying(true);
    setVerifyError(null);
    try {
      const response = await verifyReport({
        ...result,
        observed_at: observedAt?.trim() ? observedAt.trim() : null,
        has_image: hasImage,
      });
      setVerification(response);
    } catch (err) {
      setVerifyError(
        err instanceof Error
          ? err.message
          : "Unable to run deterministic verification right now.",
      );
    } finally {
      setIsVerifying(false);
    }
  };

  const hasAnyLocation =
    Boolean(result.location.state) ||
    Boolean(result.location.city) ||
    Boolean(result.location.locality);

  return (
    <div className="space-y-8">
      {/* Stage 1: AI Extraction (Gemini) */}
      <section
        aria-label="Stage 1: Gemini structured extraction results"
        className="space-y-6 rounded-editorial border border-hairline bg-surface p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline pb-3">
          <span className="font-mono text-xs uppercase tracking-widest text-muted-ink">
            Stage 1 · AI Extraction (Probabilistic)
          </span>
          <button
            type="button"
            onClick={onEditResubmit}
            className="inline-flex items-center gap-1.5 rounded-editorial border border-hairline bg-canvas px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:bg-surface-alt"
          >
            <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
            Return to Editing
          </button>
        </div>

        {/* Mandatory Verification Status Notice */}
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-editorial border border-amber-700/35 bg-amber-500/10 px-4 py-3 dark:border-amber-400/40"
        >
          <Clock
            className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300"
            aria-hidden="true"
          />
          <div>
            <p className="text-sm font-semibold text-ink">
              AI analysis complete — independent verification pending.
            </p>
            <p className="font-mono text-xs text-muted-ink">
              Processing status: {result.processing_status}
            </p>
          </div>
        </div>

        {/* Title, Category, Severity */}
        <div className="border-b border-hairline pb-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-editorial border border-hairline bg-canvas px-2.5 py-0.5 font-mono text-xs text-accent">
              {CATEGORY_DISPLAY[result.category]}
            </span>
            <span className="font-mono text-xs text-muted-ink">
              Type: {result.incident_type}
            </span>
            <span
              className={`rounded-editorial border px-2.5 py-0.5 font-mono text-xs uppercase ${SEVERITY_STYLE[result.severity]}`}
            >
              Severity: {result.severity}
            </span>
          </div>
          <h2 className="mt-3 text-xl font-semibold tracking-tight text-ink sm:text-2xl">
            {result.title}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-ink">
            {result.description}
          </p>
        </div>

        {/* User-provided Location & Suggested Department */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-editorial border border-hairline bg-canvas p-4">
            <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-muted-ink">
              <MapPin className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              User-Provided Location
            </div>
            {hasAnyLocation ? (
              <dl className="mt-2.5 space-y-1 text-sm">
                <div className="flex justify-between gap-2">
                  <dt className="text-muted-ink">State:</dt>
                  <dd className="font-medium text-ink">
                    {result.location.state ?? "Not provided"}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-muted-ink">City:</dt>
                  <dd className="font-medium text-ink">
                    {result.location.city ?? "Not provided"}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-muted-ink">Locality:</dt>
                  <dd className="font-medium text-ink">
                    {result.location.locality ?? "Not provided"}
                  </dd>
                </div>
              </dl>
            ) : (
              <p className="mt-2 text-sm text-muted-ink">
                No location fields were provided.
              </p>
            )}
          </div>

          <div className="rounded-editorial border border-hairline bg-canvas p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-muted-ink">
                <Building2
                  className="h-3.5 w-3.5 text-accent"
                  aria-hidden="true"
                />
                Suggested Department
              </span>
              <span className="font-mono text-[11px] text-muted-ink">
                {result.suggested_department.confirmed
                  ? "Confirmed"
                  : "Unconfirmed"}
              </span>
            </div>
            <p className="mt-2.5 text-sm font-semibold text-ink">
              {result.suggested_department.name}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-muted-ink">
              {result.suggested_department.reason}
            </p>
          </div>
        </div>

        {/* Separated Facts vs Visual Observations */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-editorial border border-hairline p-4">
            <h3 className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-muted-ink">
              <FileText
                className="h-3.5 w-3.5 text-accent"
                aria-hidden="true"
              />
              User-Provided Facts
            </h3>
            {result.user_provided_facts.length === 0 ? (
              <p className="mt-2 text-xs text-muted-ink">
                No specific written facts extracted.
              </p>
            ) : (
              <ul className="mt-2.5 list-disc space-y-1.5 pl-4 text-sm text-ink">
                {result.user_provided_facts.map((fact, idx) => (
                  <li key={`fact-${idx}`}>{fact}</li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-editorial border border-hairline p-4">
            <h3 className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-muted-ink">
              <Eye className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              Visual Observations (AI)
            </h3>
            {result.visual_observations.length === 0 ? (
              <p className="mt-2 text-xs text-muted-ink">
                No visual observations (no image provided or none discernible).
              </p>
            ) : (
              <ul className="mt-2.5 list-disc space-y-1.5 pl-4 text-sm text-ink">
                {result.visual_observations.map((obs, idx) => (
                  <li key={`vis-${idx}`}>{obs}</li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Image Consistency */}
        <div className="rounded-editorial border border-hairline bg-canvas p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-mono text-xs uppercase tracking-wider text-muted-ink">
              Image-Description Consistency
            </h3>
            <span className="font-mono text-xs font-medium text-accent">
              {CONSISTENCY_LABEL[result.image_consistency.status]}
            </span>
          </div>
          <p className="mt-2 text-sm text-ink">
            {result.image_consistency.explanation}
          </p>
        </div>

        {/* Missing Information & Recommended Next Steps */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-editorial border border-hairline p-4">
            <h3 className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-muted-ink">
              <AlertTriangle
                className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400"
                aria-hidden="true"
              />
              AI-Flagged Missing Information
            </h3>
            {result.missing_information.length === 0 ? (
              <p className="mt-2 text-xs text-muted-ink">
                No obvious missing fields flagged at extraction stage.
              </p>
            ) : (
              <ul className="mt-2.5 list-disc space-y-1.5 pl-4 text-sm text-ink">
                {result.missing_information.map((item, idx) => (
                  <li key={`missing-${idx}`}>{item}</li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-editorial border border-hairline p-4">
            <h3 className="font-mono text-xs uppercase tracking-wider text-muted-ink">
              Recommended Next Steps
            </h3>
            {result.recommended_next_steps.length === 0 ? (
              <p className="mt-2 text-xs text-muted-ink">
                No next steps generated.
              </p>
            ) : (
              <ul className="mt-2.5 list-disc space-y-1.5 pl-4 text-sm text-ink">
                {result.recommended_next_steps.map((step, idx) => (
                  <li key={`step-${idx}`}>{step}</li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Uncertainties & Limitations */}
        <div className="rounded-editorial border border-hairline bg-surface-alt p-4">
          <h3 className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-muted-ink">
            <HelpCircle className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            Uncertainties &amp; Evidence Limitations
          </h3>
          {result.uncertainties.length === 0 ? (
            <p className="mt-2 text-xs text-muted-ink">
              AI extraction cannot independently verify location, timestamp, or
              authenticity.
            </p>
          ) : (
            <ul className="mt-2 list-disc space-y-1 pl-4 text-xs leading-relaxed text-muted-ink">
              {result.uncertainties.map((item, idx) => (
                <li key={`unc-${idx}`}>{item}</li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* Stage 2: Deterministic Verification Engine */}
      <section
        aria-label="Stage 2: Deterministic verification engine"
        className="space-y-5 rounded-editorial border-2 border-accent/40 bg-surface p-6"
      >
        <div className="flex flex-col justify-between gap-3 border-b border-hairline pb-4 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-accent">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              Stage 2 · Deterministic Verification (Rule-Based)
            </div>
            <p className="mt-1 text-xs text-muted-ink">
              Evaluates completeness, internal consistency, and image relevance
              using deterministic Python rules—independent of Gemini.
            </p>
          </div>

          {!verification && (
            <button
              type="button"
              onClick={() => void handleRunVerification()}
              disabled={isVerifying}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-editorial bg-accent px-4 py-2.5 text-sm font-medium transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isVerifying ? (
                <>
                  <Loader2
                    className="h-4 w-4 animate-spin"
                    aria-hidden="true"
                  />
                  Running Verification...
                </>
              ) : (
                <>
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  Run Deterministic Verification
                </>
              )}
            </button>
          )}
        </div>

        {isVerifying && (
          <div
            role="status"
            className="flex items-center gap-3 rounded-editorial border border-hairline bg-canvas p-4 text-sm text-ink"
          >
            <Loader2
              className="h-4 w-4 animate-spin text-accent"
              aria-hidden="true"
            />
            <span>Evaluating completeness, location, and consistency rules...</span>
          </div>
        )}

        {verifyError && (
          <div
            role="alert"
            className="space-y-3 rounded-editorial border border-red-700/35 bg-red-500/10 p-4 text-xs text-red-800 dark:border-red-400/40 dark:text-red-300"
          >
            <div className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <div>
                <p className="font-semibold">Verification request failed</p>
                <p className="mt-1">{verifyError}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void handleRunVerification()}
              disabled={isVerifying}
              className="inline-flex items-center gap-1.5 rounded-editorial border border-red-700/35 bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:bg-surface-alt"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Retry Verification
            </button>
          </div>
        )}

        {verification && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span
                className={`inline-flex items-center gap-1.5 rounded-editorial border px-3 py-1 font-mono text-xs font-medium ${VERIFICATION_STATUS_DISPLAY[verification.verification_status].style}`}
              >
                {VERIFICATION_STATUS_DISPLAY[verification.verification_status].label}
              </span>
              {verification.human_review_required && (
                <span className="font-mono text-xs text-muted-ink">
                  Human review required: Yes
                </span>
              )}
            </div>

            <div>
              <h3 className="text-base font-semibold text-ink">
                {verification.overall_result}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-ink">
                {verification.explanation}
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-editorial border border-hairline bg-canvas p-4">
                <h4 className="font-mono text-xs uppercase tracking-wider text-muted-ink">
                  Passed Checks ({verification.passed_checks.length})
                </h4>
                <ul className="mt-2.5 space-y-1.5 text-xs text-ink">
                  {verification.passed_checks.map((chk) => (
                    <li key={chk} className="flex items-center gap-2">
                      <CheckCircle2
                        className="h-3.5 w-3.5 shrink-0 text-accent"
                        aria-hidden="true"
                      />
                      <span>{CHECK_LABELS[chk] ?? chk}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-editorial border border-hairline bg-canvas p-4">
                <h4 className="font-mono text-xs uppercase tracking-wider text-muted-ink">
                  Failed Checks ({verification.failed_checks.length})
                </h4>
                {verification.failed_checks.length === 0 ? (
                  <p className="mt-2.5 text-xs text-muted-ink">
                    No deterministic checks failed.
                  </p>
                ) : (
                  <ul className="mt-2.5 space-y-1.5 text-xs text-ink">
                    {verification.failed_checks.map((chk) => (
                      <li key={chk} className="flex items-center gap-2">
                        <XCircle
                          className="h-3.5 w-3.5 shrink-0 text-red-600 dark:text-red-400"
                          aria-hidden="true"
                        />
                        <span>{CHECK_LABELS[chk] ?? chk}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            {verification.missing_information.length > 0 && (
              <div className="rounded-editorial border border-amber-700/35 bg-amber-500/10 p-4 dark:border-amber-400/40">
                <h4 className="font-mono text-xs uppercase tracking-wider text-amber-800 dark:text-amber-300">
                  Required Information Missing
                </h4>
                <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-ink">
                  {verification.missing_information.map((item, idx) => (
                    <li key={`ver-missing-${idx}`}>{item}</li>
                  ))}
                </ul>
              </div>
            )}

            {verification.inconsistencies.length > 0 && (
              <div className="rounded-editorial border border-red-700/35 bg-red-500/10 p-4 dark:border-red-400/40">
                <h4 className="font-mono text-xs uppercase tracking-wider text-red-800 dark:text-red-300">
                  Detected Inconsistencies
                </h4>
                <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-ink">
                  {verification.inconsistencies.map((item, idx) => (
                    <li key={`ver-inc-${idx}`}>{item}</li>
                  ))}
                </ul>
              </div>
            )}

            {verification.warnings.length > 0 && (
              <div className="rounded-editorial border border-hairline bg-surface-alt p-4">
                <h4 className="font-mono text-xs uppercase tracking-wider text-muted-ink">
                  Verification Warnings &amp; Disclaimers
                </h4>
                <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-muted-ink">
                  {verification.warnings.map((w, idx) => (
                    <li key={`ver-warn-${idx}`}>{w}</li>
                  ))}
                </ul>
              </div>
            )}

            {verification.duplicate_candidates.length > 0 && (
              <div className="rounded-editorial border border-amber-700/35 bg-amber-500/10 p-4 dark:border-amber-400/40">
                <h4 className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-amber-800 dark:text-amber-300">
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  Potential Duplicate Candidates (Human Review Required)
                </h4>
                <ul className="mt-2.5 space-y-2 text-xs text-ink">
                  {verification.duplicate_candidates.map((cand) => (
                    <li
                      key={cand.reference_code}
                      className="rounded-editorial border border-hairline bg-surface p-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono font-semibold text-accent">
                          {cand.reference_code}
                        </span>
                        <span className="text-muted-ink">
                          {cand.city ?? "Unknown city"}
                          {cand.locality ? ` · ${cand.locality}` : ""}
                        </span>
                      </div>
                      <p className="mt-1 font-medium text-ink">{cand.title}</p>
                      <p className="mt-1 text-muted-ink">
                        Reasons: {cand.similarity_reasons.join("; ")}
                      </p>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Stage 3: Save & Persist Report */}
            <div className="border-t border-hairline pt-5">
              {!savedReport ? (
                <div className="space-y-3">
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={onEditResubmit}
                        disabled={isSaving}
                        className="inline-flex items-center gap-1.5 rounded-editorial border border-hairline bg-canvas px-4 py-2 text-xs font-medium text-ink transition-colors hover:bg-surface-alt disabled:opacity-60"
                      >
                        <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                        Return to Editing
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleRunVerification()}
                        disabled={isVerifying || isSaving}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-accent hover:underline disabled:opacity-60"
                      >
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                        Re-run Verification
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => void handleSaveReport()}
                      disabled={isSaving}
                      className="inline-flex items-center justify-center gap-2 rounded-editorial bg-accent px-5 py-2.5 text-sm font-medium transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {isSaving ? (
                        <>
                          <Loader2
                            className="h-4 w-4 animate-spin"
                            aria-hidden="true"
                          />
                          Saving Report...
                        </>
                      ) : (
                        <>
                          <Save className="h-4 w-4" aria-hidden="true" />
                          Save &amp; Persist Report
                        </>
                      )}
                    </button>
                  </div>

                  {saveError && (
                    <div
                      role="alert"
                      className="flex flex-col gap-2 rounded-editorial border border-red-700/35 bg-red-500/10 p-3.5 text-xs text-red-800 dark:border-red-400/40 dark:text-red-300"
                    >
                      <div className="flex items-start gap-2">
                        <AlertCircle
                          className="mt-0.5 h-4 w-4 shrink-0"
                          aria-hidden="true"
                        />
                        <span>{saveError}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleSaveReport()}
                        className="inline-flex items-center gap-1.5 self-start rounded-editorial border border-red-700/35 bg-surface px-3 py-1 text-xs font-medium text-ink hover:bg-surface-alt"
                      >
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                        Retry Save
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div
                  role="status"
                  className="space-y-3 rounded-editorial border border-forest/40 bg-forest/10 p-5 dark:border-lime/40 dark:bg-lime/10"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="flex items-center gap-2 text-sm font-semibold text-ink">
                      <CheckCircle2
                        className="h-4 w-4 text-accent"
                        aria-hidden="true"
                      />
                      Report Persisted
                    </span>
                    <span className="font-mono text-sm font-semibold text-accent">
                      {savedReport.report_reference}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-muted-ink">
                    Saved with lifecycle status{" "}
                    <span className="font-mono text-ink">
                      {savedReport.status}
                    </span>{" "}
                    and deterministic status{" "}
                    <span className="font-mono text-ink">
                      {savedReport.verification_status}
                    </span>
                    . Saving a report records it in CivicBridge for human
                    review; it does not mean a government department has
                    received or accepted the report.
                  </p>
                  <Link
                    to={`/reports/${savedReport.id}`}
                    state={{ initialReport: savedReport }}
                    className="inline-flex items-center gap-1.5 rounded-editorial bg-accent px-4 py-2 text-xs font-medium"
                  >
                    View Saved Incident Dossier
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
