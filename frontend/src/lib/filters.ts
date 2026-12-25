import type { CapturedRequest, RequestFilters } from "../types/webhook";

const bodyTextCache = new WeakMap<CapturedRequest, string>();
const bodySearchCache = new WeakMap<CapturedRequest, string>();

/** Decode the stored base64 body to UTF-8 text once per record. */
export function decodeBodyText(record: CapturedRequest): string {
  const cached = bodyTextCache.get(record);
  if (cached !== undefined) return cached;
  let text = "";
  if (record.body_base64) {
    try {
      const binary = atob(record.body_base64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
      text = new TextDecoder().decode(bytes);
    } catch {
      text = "";
    }
  }
  bodyTextCache.set(record, text);
  return text;
}

function bodySearchText(record: CapturedRequest): string {
  const cached = bodySearchCache.get(record);
  if (cached !== undefined) return cached;
  const lower = decodeBodyText(record).toLowerCase();
  bodySearchCache.set(record, lower);
  return lower;
}

/** Whether a captured request satisfies the active method filter. */
export function requestMatchesFilters(
  record: CapturedRequest,
  filters: RequestFilters,
): boolean {
  return filters.method === "ALL" || record.method.toUpperCase() === filters.method.toUpperCase();
}

/** Free-text search across method, path, query, ID, content type, and raw body. */
export function requestMatchesSearch(record: CapturedRequest, query: string): boolean {
  const term = query.trim().toLowerCase();
  if (!term) return true;
  return (
    record.method.toLowerCase().includes(term) ||
    record.path.toLowerCase().includes(term) ||
    record.query.toLowerCase().includes(term) ||
    record.id.toLowerCase().includes(term) ||
    (record.content_type ?? "").toLowerCase().includes(term) ||
    bodySearchText(record).includes(term)
  );
}
