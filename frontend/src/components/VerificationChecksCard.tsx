import { CheckCircle2, ShieldCheck, XCircle } from "lucide-react";

import type { PersistedReportDetail } from "../types/civic";

export interface VerificationChecksCardProps {
  verification: NonNullable<PersistedReportDetail["latest_verification"]>;
}

export function VerificationChecksCard({
  verification,
}: VerificationChecksCardProps) {
  return (
    <section className="rounded-editorial border border-hairline bg-surface p-6">
      <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-accent">
        <ShieldCheck className="h-4 w-4" aria-hidden="true" />
        2. Deterministic Validation Results
      </div>
      <p className="mt-2 text-sm font-medium text-ink">
        {verification.overall_result}
      </p>
      <p className="mt-1 text-xs leading-relaxed text-muted-ink">
        {verification.explanation}
      </p>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div className="rounded-editorial border border-hairline bg-canvas p-3.5">
          <p className="font-mono text-[11px] uppercase tracking-wider text-muted-ink">
            Passed Checks ({verification.passed_checks.length})
          </p>
          <ul className="mt-2 space-y-1 text-xs text-ink">
            {verification.passed_checks.map((check) => (
              <li key={check} className="flex items-center gap-1.5">
                <CheckCircle2
                  className="h-3.5 w-3.5 text-accent"
                  aria-hidden="true"
                />
                {check}
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-editorial border border-hairline bg-canvas p-3.5">
          <p className="font-mono text-[11px] uppercase tracking-wider text-muted-ink">
            Failed Checks ({verification.failed_checks.length})
          </p>
          {verification.failed_checks.length === 0 ? (
            <p className="mt-2 text-xs text-muted-ink">None</p>
          ) : (
            <ul className="mt-2 space-y-1 text-xs text-ink">
              {verification.failed_checks.map((check) => (
                <li key={check} className="flex items-center gap-1.5">
                  <XCircle
                    className="h-3.5 w-3.5 text-red-600 dark:text-red-400"
                    aria-hidden="true"
                  />
                  {check}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {verification.missing_information.length > 0 && (
        <div className="mt-4 rounded-editorial border border-amber-700/35 bg-amber-500/10 p-3.5 text-xs dark:border-amber-400/40">
          <p className="font-semibold text-ink">Missing Information</p>
          <ul className="mt-1 list-disc pl-4 text-muted-ink">
            {verification.missing_information.map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
