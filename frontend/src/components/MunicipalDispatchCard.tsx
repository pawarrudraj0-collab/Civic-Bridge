import { Building2, ExternalLink, Mail } from "lucide-react";

import type { MunicipalRoute } from "../utils/civicRouting";

export interface MunicipalDispatchCardProps {
  route: MunicipalRoute;
  isUnlocked: boolean;
  mailtoHref: string;
}

export function MunicipalDispatchCard({
  route,
  isUnlocked,
  mailtoHref,
}: MunicipalDispatchCardProps) {
  return (
    <section className="rounded-editorial border border-hairline bg-surface p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline pb-3">
        <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-accent">
          <Building2 className="h-4 w-4" aria-hidden="true" />
          Municipal Routing &amp; Assisted Dispatch
        </div>
        <span className="font-mono text-[11px] text-muted-ink">
          {isUnlocked ? "Ready for citizen dispatch" : "Gated until verified"}
        </span>
      </div>

      <dl className="mt-4 space-y-2 text-xs">
        <div>
          <dt className="font-mono text-[11px] uppercase tracking-wider text-muted-ink">
            Matched Authority
          </dt>
          <dd className="mt-0.5 text-sm font-semibold text-ink">
            {route.authorityName}
          </dd>
        </div>
        <div>
          <dt className="font-mono text-[11px] uppercase tracking-wider text-muted-ink">
            Responsible Department
          </dt>
          <dd className="mt-0.5 font-medium text-ink">
            {route.departmentName}
          </dd>
        </div>
        {route.publicHelpline && (
          <div>
            <dt className="font-mono text-[11px] uppercase tracking-wider text-muted-ink">
              Public Helpline
            </dt>
            <dd className="mt-0.5 font-mono text-ink">
              {route.publicHelpline}
            </dd>
          </div>
        )}
        <div>
          <dt className="font-mono text-[11px] uppercase tracking-wider text-muted-ink">
            Official Grievance Portal
          </dt>
          <dd className="mt-0.5 text-ink">{route.portalName}</dd>
        </div>
      </dl>

      <p className="mt-3 text-xs text-muted-ink">{route.coverageNote}</p>

      {!isUnlocked && (
        <p className="mt-3 rounded-editorial border border-amber-700/35 bg-amber-500/10 p-3 text-xs text-amber-800 dark:border-amber-400/40 dark:text-amber-300">
          Assisted dispatch is unlocked only after deterministic verification
          reaches <code>evidence_sufficient</code>.
        </p>
      )}

      <div className="mt-4 flex flex-wrap gap-3 print:hidden">
        {isUnlocked ? (
          <>
            <a
              href={mailtoHref}
              className="inline-flex items-center gap-1.5 rounded-editorial bg-accent px-4 py-2 text-xs font-medium transition-opacity hover:opacity-90"
            >
              <Mail className="h-3.5 w-3.5" aria-hidden="true" />
              Prepare Email Dispatch
            </a>
            <a
              href={route.portalUrl}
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
  );
}
