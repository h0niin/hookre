import type { CapturedRequest } from "../types/webhook";
import { decodeBody, filterReplayHeaders } from "./body";

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatShortTime(isoTimestamp: string): string {
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) return isoTimestamp;
  return date.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
}

export function formatFullTimestamp(isoTimestamp: string): string {
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) return isoTimestamp;
  return date.toLocaleString([], {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
}

export function formatRelativeTime(isoTimestamp: string): string {
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) return "";
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSec < 10) return "just now";
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay}d ago`;
}

export function formatContentTypeShort(contentType: string | null): string {
  if (!contentType) return "none";
  return contentType.split(";")[0].trim() || "none";
}

function escapeSingleQuotes(value: string): string {
  return value.replace(/'/g, "'\\''");
}

export function buildCurlSnippet(record: CapturedRequest): string {
  const parts: string[] = [`curl -X ${record.method} '${escapeSingleQuotes(record.url)}'`];
  const headers = filterReplayHeaders(record.headers);
  for (const [key, value] of Object.entries(headers)) {
    parts.push(`  -H '${escapeSingleQuotes(`${key}: ${value}`)}'`);
  }
  const decoded = decodeBody(record.body_base64, record.content_type);
  if (decoded.kind !== "empty" && decoded.kind !== "binary") {
    parts.push(`  --data-raw '${escapeSingleQuotes(decoded.rawText)}'`);
  } else if (decoded.kind === "binary") {
    parts.push(`  # binary body (${formatBytes(record.body_size)}) omitted`);
  }
  return parts.join(" \\\n");
}

export function buildSendExampleCurl(endpointUrl: string, kind: "json" | "get"): string {
  if (kind === "get") {
    return `curl '${escapeSingleQuotes(endpointUrl)}?source=local&attempt=1'`;
  }
  return [
    `curl -X POST '${escapeSingleQuotes(endpointUrl)}' \\`,
    `  -H 'Content-Type: application/json' \\`,
    `  -H 'X-Event: invoice.paid' \\`,
    `  -d '{"event":"invoice.paid","amount":4200}'`,
  ].join("\n");
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall back to execCommand below
  }
  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand("copy");
    textarea.remove();
    return ok;
  } catch {
    return false;
  }
}
