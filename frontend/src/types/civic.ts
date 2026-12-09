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
