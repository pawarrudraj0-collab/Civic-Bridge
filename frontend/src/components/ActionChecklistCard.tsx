import { Check, ClipboardCopy, ListChecks } from "lucide-react";

export interface ActionChecklistCardProps {
  actionSteps: string[];
  checkedSteps: Record<number, boolean>;
  isChecklistUnlocked: boolean;
  completedCount: number;
  copiedNotice: boolean;
  copyError: string | null;
  onToggleStep: (index: number) => void;
  onCopyNotice: () => void;
}

export function ActionChecklistCard({
  actionSteps,
  checkedSteps,
  isChecklistUnlocked,
  completedCount,
  copiedNotice,
  copyError,
  onToggleStep,
  onCopyNotice,
}: ActionChecklistCardProps) {
  return (
    <section className="rounded-editorial border border-hairline bg-surface p-6">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-hairline pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 font-mono text-xs uppercase tracking-wider text-accent">
            <ListChecks className="h-4 w-4" aria-hidden="true" />
            Recommended Field &amp; Escalation Checklist
            {actionSteps.length > 0 && (
              <span className="rounded-editorial border border-hairline bg-canvas px-2 py-0.5 text-[11px] text-ink">
                {completedCount} / {actionSteps.length} completed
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
          onClick={onCopyNotice}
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
        Use &ldquo;Copy Civic Escalation Notice&rdquo; to paste this verified
        dossier (including your checked checklist items) directly into the
        official municipal portal complaint box or attach it to an email.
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
                    onChange={() => onToggleStep(idx)}
                    className="mt-0.5 h-4 w-4 rounded-editorial border-hairline accent-[var(--cb-accent)]"
                  />
                  <span
                    className={
                      checked ? "text-muted-ink line-through" : "text-ink"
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
        municipal filing portal. Any copied notice is for citizen or reviewer
        follow-up only.
      </p>
    </section>
  );
}
