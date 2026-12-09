export type CivicCategory =
  | "roads_footpaths"
  | "water_drainage"
  | "solid_waste"
  | "streetlighting_electrical"
  | "public_transit_encroachment"
  | "civic_infrastructure";

export type VerificationStatus =
  | "verified"
  | "needs_evidence"
  | "pending_review"
  | "flagged";

export type AnalysisCategory =
  | "roads"
  | "sanitation"
  | "water"
  | "electricity"
  | "public_safety"
  | "public_infrastructure"
  | "other";

export type AnalysisSeverity = "low" | "medium" | "high" | "unknown";

export type ImageConsistencyStatus =
  | "consistent"
  | "inconsistent"
  | "unclear"
  | "not_applicable";

export interface AnalysisLocation {
  state: string | null;
  city: string | null;
  locality: string | null;
}

export interface SuggestedDepartment {
  name: string;
  reason: string;
  confirmed: boolean;
}

export interface ImageConsistency {
  status: ImageConsistencyStatus;
  explanation: string;
}

export interface CivicAnalysisResponse {
  category: AnalysisCategory;
  incident_type: string;
  title: string;
  description: string;
  severity: AnalysisSeverity;
  location: AnalysisLocation;
  observations: string[];
  user_provided_facts: string[];
  visual_observations: string[];
  missing_information: string[];
  suggested_department: SuggestedDepartment;
  recommended_next_steps: string[];
  image_consistency: ImageConsistency;
  uncertainties: string[];
  processing_status: "awaiting_verification";
}

export type DeterministicVerificationStatus =
  | "evidence_sufficient"
  | "needs_information"
  | "unverified";

export interface DuplicateCandidateMatch {
  reference_code: string;
  title: string;
  category: AnalysisCategory;
  city: string | null;
  locality: string | null;
  observed_at: string | null;
  similarity_reasons: string[];
  requires_human_review: boolean;
}

export interface DeterministicVerificationResponse {
  verification_status: DeterministicVerificationStatus;
  overall_result: string;
  checks_performed: string[];
  passed_checks: string[];
  failed_checks: string[];
  warnings: string[];
  missing_information: string[];
  inconsistencies: string[];
  duplicate_candidates: DuplicateCandidateMatch[];
  human_review_required: boolean;
  explanation: string;
}

export interface VerifyReportPayload extends CivicAnalysisResponse {
  observed_at?: string | null;
  has_image?: boolean | null;
}

export type ReportLifecycleStatus =
  | "draft"
  | "needs_information"
  | "awaiting_human_review"
  | "in_review"
  | "archived";

export interface SafeEvidenceMetadata {
  id: string;
  original_filename: string;
  mime_type: string;
  file_size: number;
  created_at: string;
}

export interface PersistedVerificationRecord {
  id: string;
  verification_status: DeterministicVerificationStatus;
  overall_result: string;
  explanation: string;
  checks_performed: string[];
  passed_checks: string[];
  failed_checks: string[];
  missing_information: string[];
  inconsistencies: string[];
  warnings: string[];
  duplicate_candidates: DuplicateCandidateMatch[];
  human_review_required: boolean;
  created_at: string;
}

export interface ReportActivityItem {
  id: string;
  activity_type: string;
  description: string;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface PersistedReportSummary {
  id: string;
  report_reference: string;
  title: string;
  description: string;
  category: AnalysisCategory;
  severity: AnalysisSeverity;
  incident_type: string;
  state: string | null;
  city: string | null;
  locality: string | null;
  observed_at: string | null;
  status: ReportLifecycleStatus;
  verification_status: DeterministicVerificationStatus;
  created_at: string;
  updated_at: string;
}

export interface PaginatedReportsResponse {
  items: PersistedReportSummary[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface PersistedReportDetail extends PersistedReportSummary {
  ai_extraction: {
    observations?: string[];
    user_provided_facts?: string[];
    visual_observations?: string[];
    suggested_department?: SuggestedDepartment;
    recommended_next_steps?: string[];
    image_consistency?: ImageConsistency;
    uncertainties?: string[];
  };
  evidence: SafeEvidenceMetadata[];
  latest_verification: PersistedVerificationRecord | null;
  activity: ReportActivityItem[];
}

export interface SignedEvidenceUrlResponse {
  signed_url: string;
  expires_in_seconds: number;
  mime_type: string;
  original_filename: string;
}

export interface AnalyzeReportPayload {
  description?: string;
  state?: string;
  city?: string;
  locality?: string;
  observedAt?: string;
  image?: File | null;
}

export interface LocationInfo {
  state: string;
  city: string;
  locality: string;
}

export interface ExtractedIntelligence {
  summary: string;
  category: CivicCategory;
  severity: string;
  affected_asset?: string;
  landmarks: string[];
  recommended_department?: string;
}

export interface VerificationAssessment {
  status: VerificationStatus;
  completenessScore: number;
  missingFields: string[];
  consistencyNotes: string[];
  recommendedNextSteps: string[];
}

export interface ActivityEvent {
  timestamp: string;
  actor: string;
  action: string;
  note?: string;
}

export interface EvidencePreview {
  filename: string;
  capturedContext: string;
  mimeType: string;
  hasPhoto: boolean;
}

export interface CivicReport {
  id: string;
  referenceCode: string;
  title: string;
  description: string;
  category: CivicCategory;
  location: LocationInfo;
  observationDate: string;
  submittedAt: string;
  evidence: EvidencePreview;
  extracted: {
    summary: string;
    category: CivicCategory;
    severity: "Low" | "Moderate" | "High" | "Critical";
    affectedAsset: string;
    landmarks: string[];
    recommendedDepartment: string;
  };
  verification: VerificationAssessment;
  timeline: ActivityEvent[];
  isDemoRecord: true;
}

export interface HealthResponse {
  status: "ok";
  service: string;
  version: string;
  environment: string;
  timestamp: string;
  integrations: Record<string, string>;
}
