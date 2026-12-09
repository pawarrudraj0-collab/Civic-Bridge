import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  Camera,
  CheckCircle2,
  MapPin,
} from "lucide-react";
import { Link, useParams } from "react-router-dom";

import { DemoNoticeBanner } from "../components/DemoNoticeBanner";
import { StatusBadge } from "../components/StatusBadge";
import { CATEGORY_LABELS, DEMO_REPORTS } from "../data/demoReports";

export function IncidentDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const report = DEMO_REPORTS.find(
    (item) => item.id === id || item.referenceCode === id,
  );

  if (!report) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center sm:px-6">
        <p className="font-mono text-xs uppercase tracking-widest text-accent">
          Record Not Found
        </p>
        <h1 className="mt-2 text-2xl font-semibold text-ink">
          Incident dossier &ldquo;{id}&rdquo; could not be located
        </h1>
        <p className="mt-2 text-sm text-muted-ink">
          In Phase 01, only illustrative sample dossiers are available. Return
          to the dashboard to inspect an active sample record.
        </p>
        <Link
          to="/dashboard"
          className="mt-6 inline-flex items-center gap-2 rounded-editorial bg-accent px-4 py-2.5 text-sm font-medium"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Dashboard
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 lg:py-12">
      <Link
        to="/dashboard"
        className="inline-flex items-center gap-1.5 text-sm text-muted-ink hover:text-ink"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to Intelligence Dashboard
      </Link>

      <div className="mt-5">
        <DemoNoticeBanner
          title="Sample Dossier"
          message="This detail view is populated from the Phase 01 demo dataset and structured to match future Gemini extraction and deterministic verification API payloads."
        />
      </div>

      {/* Header */}
      <div className="mt-6 flex flex-col justify-between gap-4 border-b border-hairline pb-6 sm:flex-row sm:items-start">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="font-mono text-sm font-medium text-accent">
              {report.referenceCode}
            </span>
            <span className="text-muted-ink">·</span>
            <span className="font-mono text-xs uppercase tracking-wider text-muted-ink">
              {CATEGORY_LABELS[report.category]}
            </span>
          </div>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            {report.title}
          </h1>
        </div>

        <div className="flex shrink-0 flex-col items-start gap-1.5 sm:items-end">
          <StatusBadge status={report.verification.status} />
          <span className="font-mono text-xs text-muted-ink">
            Completeness Score: {report.verification.completenessScore}%
          </span>
        </div>
      </div>

      {/* Main Two-Column Dossier */}
      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          {/* Citizen Description */}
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
                    {report.location.locality}
                  </p>
                  <p className="text-xs text-muted-ink">
                    {report.location.city}, {report.location.state}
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
                    Observation Date
                  </p>
                  <p className="mt-0.5 font-mono font-medium text-ink">
                    {report.observationDate}
                  </p>
                  <p className="text-xs text-muted-ink">
                    Submitted:{" "}
                    {new Date(report.submittedAt).toLocaleDateString("en-IN", {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                    })}
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* Extracted Intelligence */}
          <section className="rounded-editorial border border-hairline bg-surface p-6">
            <div className="flex items-center justify-between">
              <h2 className="font-mono text-xs uppercase tracking-wider text-muted-ink">
                Extracted Information (Schema Preview)
              </h2>
              <span className="font-mono text-xs text-accent">
                Severity: {report.extracted.severity}
              </span>
            </div>

            <p className="mt-3 text-sm leading-relaxed text-ink">
              {report.extracted.summary}
            </p>

            <dl className="mt-4 grid gap-4 border-t border-hairline pt-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="font-mono text-[11px] uppercase tracking-wider text-muted-ink">
                  Affected Asset
                </dt>
                <dd className="mt-1 font-medium text-ink">
                  {report.extracted.affectedAsset}
                </dd>
              </div>
              <div>
                <dt className="font-mono text-[11px] uppercase tracking-wider text-muted-ink">
                  Candidate Department
                </dt>
                <dd className="mt-1 font-medium text-ink">
                  {report.extracted.recommendedDepartment}
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="font-mono text-[11px] uppercase tracking-wider text-muted-ink">
                  Extracted Landmarks
                </dt>
                <dd className="mt-1.5 flex flex-wrap gap-2">
                  {report.extracted.landmarks.map((lm) => (
                    <span
                      key={lm}
                      className="rounded-editorial border border-hairline bg-canvas px-2.5 py-1 font-mono text-xs text-ink"
                    >
                      {lm}
                    </span>
                  ))}
                </dd>
              </div>
            </dl>
          </section>

          {/* Missing Info & Next Steps */}
          <section className="grid gap-6 sm:grid-cols-2">
            <div className="rounded-editorial border border-hairline bg-surface p-5">
              <h2 className="font-mono text-xs uppercase tracking-wider text-muted-ink">
                Missing Information
              </h2>
              {report.verification.missingFields.length === 0 ? (
                <p className="mt-3 flex items-center gap-2 text-sm text-accent">
                  <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  All required verification fields present.
                </p>
              ) : (
                <ul className="mt-3 space-y-2 text-sm text-ink">
                  {report.verification.missingFields.map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <AlertTriangle
                        className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400"
                        aria-hidden="true"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-editorial border border-hairline bg-surface p-5">
              <h2 className="font-mono text-xs uppercase tracking-wider text-muted-ink">
                Recommended Next Steps
              </h2>
              <ul className="mt-3 list-disc space-y-2 pl-4 text-sm text-ink">
                {report.verification.recommendedNextSteps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ul>
            </div>
          </section>
        </div>

        {/* Right Column: Evidence Preview & Activity Timeline */}
        <div className="space-y-6 lg:col-span-5">
          <section className="rounded-editorial border border-hairline bg-surface p-6">
            <h2 className="font-mono text-xs uppercase tracking-wider text-muted-ink">
              Evidence Preview
            </h2>
            <div className="mt-3 flex flex-col items-center justify-center rounded-editorial border border-dashed border-hairline bg-canvas px-4 py-10 text-center">
              <Camera className="h-7 w-7 text-muted-ink" aria-hidden="true" />
              <p className="mt-3 font-mono text-xs font-medium text-ink">
                {report.evidence.hasPhoto
                  ? report.evidence.filename
                  : "No photograph attached"}
              </p>
              <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-muted-ink">
                {report.evidence.capturedContext}
              </p>
            </div>
            <div className="mt-4 border-t border-hairline pt-3">
              <p className="font-mono text-[11px] uppercase tracking-wider text-muted-ink">
                Consistency Notes
              </p>
              <ul className="mt-2 space-y-1.5 text-xs text-muted-ink">
                {report.verification.consistencyNotes.map((note) => (
                  <li key={note}>• {note}</li>
                ))}
              </ul>
            </div>
          </section>

          <section className="rounded-editorial border border-hairline bg-surface p-6">
            <h2 className="font-mono text-xs uppercase tracking-wider text-muted-ink">
              Activity Timeline
            </h2>
            <ol className="mt-4 space-y-4 border-l border-hairline pl-4">
              {report.timeline.map((event, idx) => (
                <li key={`${event.timestamp}-${idx}`} className="relative">
                  <span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full bg-accent" />
                  <p className="font-mono text-[11px] text-muted-ink">
                    {new Date(event.timestamp).toLocaleString("en-IN", {
                      day: "2-digit",
                      month: "short",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}{" "}
                    · {event.actor}
                  </p>
                  <p className="mt-0.5 text-sm font-medium text-ink">
                    {event.action}
                  </p>
                  {event.note && (
                    <p className="mt-0.5 text-xs text-muted-ink">
                      {event.note}
                    </p>
                  )}
                </li>
              ))}
            </ol>
          </section>
        </div>
      </div>
    </div>
  );
}
