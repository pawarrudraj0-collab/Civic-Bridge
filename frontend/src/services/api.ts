import type {
  AnalyzeReportPayload,
  CivicAnalysisResponse,
  DeterministicVerificationResponse,
  HealthResponse,
  VerifyReportPayload,
} from "../types/civic";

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

export async function fetchHealthStatus(
  signal?: AbortSignal,
): Promise<HealthResponse> {
  const response = await fetch("/api/health", {
    method: "GET",
    headers: { Accept: "application/json" },
    signal,
  });

  if (!response.ok) {
    throw new ApiClientError(
      `Backend health check failed with HTTP ${response.status}`,
      response.status,
    );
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

  const response = await fetch("/api/reports/analyze", {
    method: "POST",
    body: formData,
    signal,
  });

  if (!response.ok) {
    let message = `Analysis request failed (HTTP ${response.status}).`;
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
      // Keep default message if response body is not JSON
    }
    throw new ApiClientError(message, response.status, code);
  }

  return (await response.json()) as CivicAnalysisResponse;
}

export async function verifyReport(
  payload: VerifyReportPayload,
  signal?: AbortSignal,
): Promise<DeterministicVerificationResponse> {
  const response = await fetch("/api/reports/verify", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(payload),
    signal,
  });

  if (!response.ok) {
    let message = `Verification request failed (HTTP ${response.status}).`;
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
      // Keep default message
    }
    throw new ApiClientError(message, response.status, code);
  }

  return (await response.json()) as DeterministicVerificationResponse;
}
