import { AlertCircle, Cpu, Layers, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";

export function AboutPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <p className="font-mono text-xs uppercase tracking-widest text-accent">
        Methodology &amp; Architecture
      </p>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
        Why CivicBridge separates AI extraction from deterministic verification
      </h1>
      <p className="mt-4 text-base leading-relaxed text-muted-ink">
        Indian cities generate millions of citizen grievances every year across
        ward portals, social media, and helplines. Most arrive as unstructured
        text and ambiguous photographs—making triage slow and accountability
        difficult.
      </p>

      <div className="mt-10 space-y-10 border-t border-hairline pt-10">
        <section>
          <div className="flex items-center gap-2.5">
            <Layers className="h-4 w-4 text-accent" aria-hidden="true" />
            <h2 className="text-xl font-semibold text-ink">1. The Problem</h2>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-muted-ink sm:text-base">
            Unstructured civic complaints often lack the exact details municipal
            engineers need to act: which asset failed, which landmark is
            adjacent, whether the hazard is current, and whether visual evidence
            supports the claim. At the same time, citizens rarely receive clear
            feedback on why a report stalled.
          </p>
        </section>

        <section>
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-4 w-4 text-accent" aria-hidden="true" />
            <h2 className="text-xl font-semibold text-ink">
              2. CivicBridge&apos;s Solution
            </h2>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-muted-ink sm:text-base">
            CivicBridge introduces a two-stage intelligence pipeline. First,
            multimodal AI converts free-form text and photographs into a
            standardized civic schema. Second, a deterministic verification
            engine audits that schema for completeness, temporal/spatial
            consistency, and evidence sufficiency before any report is marked
            verified.
          </p>
        </section>

        <section>
          <div className="flex items-center gap-2.5">
            <Cpu className="h-4 w-4 text-accent" aria-hidden="true" />
            <h2 className="text-xl font-semibold text-ink">
              3. How Google Gemini Is Used
            </h2>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-muted-ink sm:text-base">
            In Phase 02, the Google Gemini API will be used strictly for{" "}
            <strong className="font-medium text-ink">
              structured information extraction
            </strong>{" "}
            from citizen descriptions and uploaded photographs—identifying the
            civic category, affected infrastructure, landmarks, and candidate
            municipal department. Gemini does not approve or verify reports on
            its own.
          </p>
        </section>

        <section>
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-4 w-4 text-accent" aria-hidden="true" />
            <h2 className="text-xl font-semibold text-ink">
              4. Why Independent Verification Matters
            </h2>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-muted-ink sm:text-base">
            A deterministic verification engine (Phase 03) applies explicit,
            auditable rules: checking whether required location fields are
            present, whether observation dates are plausible, whether visual
            evidence was attached, and whether extracted landmarks align with
            the stated city and locality. When information is missing, the
            system lists the exact gaps rather than guessing.
          </p>
        </section>

        <section className="rounded-editorial border border-hairline bg-surface p-6">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="h-4 w-4 text-accent" aria-hidden="true" />
            <h2 className="text-lg font-semibold text-ink">
              5. Limitations of AI-Generated Conclusions
            </h2>
          </div>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-muted-ink">
            <li>
              <strong className="font-medium text-ink">
                Visual ambiguity:
              </strong>{" "}
              Low-light, blurry, or cropped photographs can cause any multimodal
              model to misclassify infrastructure severity or material damage.
            </li>
            <li>
              <strong className="font-medium text-ink">
                Jurisdictional nuance:
              </strong>{" "}
              Indian municipal responsibilities (ward office vs. state PWD vs.
              utility board) vary by city and road classification; suggested
              routing requires human confirmation.
            </li>
            <li>
              <strong className="font-medium text-ink">
                No automated truth claim:
              </strong>{" "}
              Completeness and internal consistency do not guarantee that an
              incident has not already been resolved on-site. Field inspection
              remains essential.
            </li>
          </ul>
        </section>
      </div>

      <div className="mt-10 flex flex-wrap gap-3 border-t border-hairline pt-8">
        <Link
          to="/report"
          className="rounded-editorial bg-accent px-5 py-2.5 text-sm font-medium transition-opacity hover:opacity-90"
        >
          Submit a Report
        </Link>
        <Link
          to="/dashboard"
          className="rounded-editorial border border-hairline bg-surface px-5 py-2.5 text-sm font-medium text-ink transition-colors hover:bg-surface-alt"
        >
          Browse Demo Dashboard
        </Link>
      </div>
    </div>
  );
}
