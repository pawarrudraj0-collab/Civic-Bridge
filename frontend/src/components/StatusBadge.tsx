import { AlertTriangle, CheckCircle2, Clock, FileWarning } from "lucide-react";

import { STATUS_LABELS } from "../data/demoReports";
import type { VerificationStatus } from "../types/civic";

const STATUS_STYLES: Record<VerificationStatus, string> = {
  verified:
    "border-forest/40 bg-forest/10 text-forest dark:border-lime/40 dark:bg-lime/15 dark:text-lime",
  needs_evidence:
    "border-amber-700/35 bg-amber-500/10 text-amber-800 dark:border-amber-400/40 dark:bg-amber-400/10 dark:text-amber-300",
  pending_review:
    "border-hairline bg-surface-alt text-ink",
  flagged:
    "border-red-700/35 bg-red-500/10 text-red-800 dark:border-red-400/40 dark:bg-red-400/10 dark:text-red-300",
};

export function StatusBadge({ status }: { status: VerificationStatus }) {
  const Icon =
    status === "verified"
      ? CheckCircle2
      : status === "needs_evidence"
        ? FileWarning
        : status === "flagged"
          ? AlertTriangle
          : Clock;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-editorial border px-2.5 py-0.5 font-mono text-xs font-medium tracking-tight ${STATUS_STYLES[status]}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      {STATUS_LABELS[status]}
    </span>
  );
}
