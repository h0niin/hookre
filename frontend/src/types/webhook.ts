/** Response from POST /api/hooks */
export interface HookRecord {
  id: string;
}

/** Locally saved hook reference stored in localStorage */
export interface SavedHook {
  id: string;
  addedAt: string;
}

/** Optional filters for GET /api/hooks/{hook_id}/requests */
export interface RequestFilters {
  method: string; // "ALL" or an HTTP method
}

/** Captured request schema returned by /api/hooks/{id}/requests and /api/requests/{id} */
export interface CapturedRequest {
  id: string;
  hook_id: string;
  timestamp: string;
  method: string;
  url: string;
  path: string;
  query: string;
  query_params: [string, string][];
  headers: Record<string, string>;
  content_type: string | null;
  body_base64: string;
  body_size: number;
}

/** SSE event emitted by GET /api/hooks/{hook_id}/events */
export interface RequestReceivedEvent {
  type: "request_received";
  hook_id: string;
  request_id: string;
  method: string;
  path: string;
  timestamp: string;
}

export interface ResyncRequiredEvent {
  type: "resync_required";
  hook_id: string;
}

export type HookSseEvent = RequestReceivedEvent | ResyncRequiredEvent;

/** Request body for POST /api/requests/{request_id}/replay */
export interface ReplayPayload {
  target_url: string;
  headers?: Record<string, string>;
  body_base64?: string;
}

/** Response body from POST /api/requests/{request_id}/replay */
export interface ReplayResult {
  status_code: number;
  headers: Record<string, string>;
  body_base64: string;
  body_size: number;
}

export type ConnectionState = "idle" | "connecting" | "connected" | "disconnected";
