import type {
  AnalyzeReportPayload,
  CivicAnalysisResponse,
  DeterministicVerificationResponse,
  HealthResponse,
  PaginatedReportsResponse,
  PersistedReportDetail,
  SignedEvidenceUrlResponse,
  VerifyReportPayload,
} from "../types/civic";

const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? "")
  .trim()
  .replace(/\/+$/, "");

function apiUrl(path: string): string {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return `${API_BASE}${normalizedPath}`;
}

export class ApiClientError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(message: string, status: number, code = "API_ERROR") {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = code;
  }
}

async function parseApiError(
  response: Response,
  fallbackMessage: string,
): Promise<ApiClientError> {
  let message = `${fallbackMessage} (HTTP ${response.status}).`;
  let code = "API_ERROR";
  try {
    const body = (await response.json()) as {
      error?: { code?: string; message?: string };
    };
    if (body.error?.message) {
      message = body.error.message;
    }
    if (body.error?.code) {
      code = body.error.code;
    }
  } catch {
    if (response.status >= 500) {
      message = `${fallbackMessage} (HTTP ${response.status}). Ensure the backend API server is running and check server logs.`;
    }
  }
  return new ApiClientError(message, response.status, code);
}

export async function fetchHealthStatus(
  signal?: AbortSignal,
): Promise<HealthResponse> {
  const response = await fetch(apiUrl("/api/health"), {
    method: "GET",
    headers: { Accept: "application/json" },
    signal,
  });

  if (!response.ok) {
    throw await parseApiError(response, "Backend health check failed");
  }

  return (await response.json()) as HealthResponse;
}

export async function analyzeReport(
  payload: AnalyzeReportPayload,
  signal?: AbortSignal,
): Promise<CivicAnalysisResponse> {
  const formData = new FormData();

  if (payload.description?.trim()) {
    formData.append("description", payload.description.trim());
  }
  if (payload.state?.trim()) {
    formData.append("state", payload.state.trim());
  }
  if (payload.city?.trim()) {
    formData.append("city", payload.city.trim());
  }
  if (payload.locality?.trim()) {
    formData.append("locality", payload.locality.trim());
  }
  if (payload.observedAt?.trim()) {
    formData.append("observed_at", payload.observedAt.trim());
  }
  if (payload.image) {
    formData.append("image", payload.image);
  }

  const response = await fetch(apiUrl("/api/reports/analyze"), {
    method: "POST",
    body: formData,
    signal,
  });

  if (!response.ok) {
    throw await parseApiError(response, "Analysis request failed");
  }

  return (await response.json()) as CivicAnalysisResponse;
}

export async function verifyReport(
  payload: VerifyReportPayload,
  signal?: AbortSignal,
): Promise<DeterministicVerificationResponse> {
  const response = await fetch(apiUrl("/api/reports/verify"), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(payload),
    signal,
  });

  if (!response.ok) {
    throw await parseApiError(response, "Verification request failed");
  }

  return (await response.json()) as DeterministicVerificationResponse;
}

export async function saveReport(
  payload: {
    analysis: CivicAnalysisResponse;
    verification: DeterministicVerificationResponse;
    observedAt?: string;
    image?: File | null;
  },
  signal?: AbortSignal,
): Promise<PersistedReportDetail> {
  const formData = new FormData();
  formData.append("analysis_json", JSON.stringify(payload.analysis));
  formData.append("verification_json", JSON.stringify(payload.verification));
  if (payload.observedAt?.trim()) {
    formData.append("observed_at", payload.observedAt.trim());
  }
  if (payload.image) {
    formData.append("image", payload.image);
  }

  const response = await fetch(apiUrl("/api/reports"), {
    method: "POST",
    body: formData,
    signal,
  });

  if (!response.ok) {
    throw await parseApiError(response, "Failed to save report");
  }

  return (await response.json()) as PersistedReportDetail;
}

export interface ListReportsParams {
  page?: number;
  pageSize?: number;
  search?: string;
  category?: string;
  state?: string;
  city?: string;
  status?: string;
  verificationStatus?: string;
}

export async function fetchReports(
  params: ListReportsParams = {},
  signal?: AbortSignal,
): Promise<PaginatedReportsResponse> {
  const query = new URLSearchParams();
  if (params.page) query.set("page", String(params.page));
  if (params.pageSize) query.set("page_size", String(params.pageSize));
  if (params.search?.trim()) query.set("search", params.search.trim());
  if (params.category && params.category !== "all") {
    query.set("category", params.category);
  }
  if (params.state && params.state !== "all") {
    query.set("state", params.state);
  }
  if (params.city?.trim()) query.set("city", params.city.trim());
  if (params.status && params.status !== "all") {
    query.set("status", params.status);
  }
  if (params.verificationStatus && params.verificationStatus !== "all") {
    query.set("verification_status", params.verificationStatus);
  }

  const response = await fetch(apiUrl(`/api/reports?${query.toString()}`), {
    method: "GET",
    headers: { Accept: "application/json" },
    signal,
  });

  if (!response.ok) {
    throw await parseApiError(response, "Unable to load reports");
  }

  return (await response.json()) as PaginatedReportsResponse;
}

export async function fetchReportById(
  id: string,
  signal?: AbortSignal,
): Promise<PersistedReportDetail> {
  const response = await fetch(
    apiUrl(`/api/reports/${encodeURIComponent(id)}`),
    {
    method: "GET",
    headers: { Accept: "application/json" },
    signal,
  });

  if (!response.ok) {
    throw await parseApiError(response, "Unable to load report details");
  }

  return (await response.json()) as PersistedReportDetail;
}

export async function fetchReportEvidenceUrl(
  id: string,
  signal?: AbortSignal,
): Promise<SignedEvidenceUrlResponse> {
  const response = await fetch(
    apiUrl(`/api/reports/${encodeURIComponent(id)}/evidence`),
    {
      method: "GET",
      headers: { Accept: "application/json" },
      signal,
    },
  );

  if (!response.ok) {
    throw await parseApiError(response, "Unable to load evidence image");
  }

  return (await response.json()) as SignedEvidenceUrlResponse;
}
