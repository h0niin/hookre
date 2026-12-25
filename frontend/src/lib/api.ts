const API_BASE_URL = (
  import.meta.env.VITE_BACKEND_URL || ""
).replace(/\/+$/, "");

function backendUrl(path: string): string {
  if (!API_BASE_URL) {
    throw new Error("VITE_BACKEND_URL is not configured");
  }

  return `${API_BASE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

import type { CapturedRequest, HookRecord, ReplayPayload, ReplayResult } from "../types/webhook";

export class ApiError extends Error {
  readonly status: number;
  readonly detail: string;

  constructor(status: number, detail: string) {
    super(detail);
    this.name = "ApiError";
    this.status = status;
    this.detail = detail;
  }
}

async function requestJson<T>(url: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(backendUrl(url), options);
  let data: unknown = null;
  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    try {
      data = await response.json();
    } catch {
      data = null;
    }
  } else {
    try {
      const text = await response.text();
      data = text ? JSON.parse(text) : null;
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    const detail =
      typeof data === "object" &&
        data !== null &&
        "detail" in data &&
        typeof (data as { detail: unknown }).detail === "string"
        ? (data as { detail: string }).detail
        : `HTTP ${response.status}${response.statusText ? ` ${response.statusText}` : ""}`;
    throw new ApiError(response.status, detail);
  }

  return data as T;
}

export function createHook(): Promise<HookRecord> {
  return requestJson<HookRecord>("/api/hooks", { method: "POST" });
}

export function listHookRequests(hookId: string, signal?: AbortSignal): Promise<CapturedRequest[]> {
  return requestJson<CapturedRequest[]>(`/api/hooks/${encodeURIComponent(hookId)}/requests`, {
    signal,
  });
}

export function getRequestDetail(requestId: string, signal?: AbortSignal): Promise<CapturedRequest> {
  return requestJson<CapturedRequest>(`/api/requests/${encodeURIComponent(requestId)}`, {
    signal,
  });
}

export function replayCapturedRequest(
  requestId: string,
  payload: ReplayPayload,
  signal?: AbortSignal,
): Promise<ReplayResult> {
  return requestJson<ReplayResult>(`/api/requests/${encodeURIComponent(requestId)}/replay`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal,
  });
}

export function getHookEventsUrl(hookId: string): string {
  return backendUrl(
    `/api/hooks/${encodeURIComponent(hookId)}/events`
  );
}

export function getHookEndpointUrl(hookId: string): string {
  return backendUrl(`/hook/${encodeURIComponent(hookId)}`);
}
