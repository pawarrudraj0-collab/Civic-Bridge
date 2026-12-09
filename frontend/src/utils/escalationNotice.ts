import type { PersistedReportDetail } from "../types/civic";
import type { MunicipalRoute } from "./civicRouting";

export function buildEscalationNotice(
  report: PersistedReportDetail,
  route: MunicipalRoute,
  actionSteps: string[],
  checkedSteps: Record<number, boolean>,
  completedCount: number,
): string {
  const ai = report.ai_extraction;
  const ver = report.latest_verification;
  const locationParts = [report.locality, report.city, report.state]
    .filter(Boolean)
    .join(", ");

  const facts =
    (ai.user_provided_facts ?? []).length > 0
      ? ai.user_provided_facts!.map((fact) => `- ${fact}`).join("\n")
      : "- None recorded";

  const visual =
    (ai.visual_observations ?? []).length > 0
      ? ai.visual_observations!.map((obs) => `- ${obs}`).join("\n")
      : "- None recorded";

  const steps =
    actionSteps.length > 0
      ? actionSteps
          .map(
            (step, idx) =>
              `${idx + 1}. [${checkedSteps[idx] ? "x" : " "}] ${step}`,
          )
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
    `Routed Authority: ${route.authorityName} — ${route.departmentName}`,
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
    `Recommended Field & Escalation Checklist (${completedCount}/${actionSteps.length} completed):`,
    steps,
    "",
    "DISCLAIMER: CivicBridge is an independent civic intelligence tool. This notice summarizes citizen-submitted data and deterministic completeness checks; it is NOT an official municipal filing or government confirmation.",
  ].join("\n");
}
