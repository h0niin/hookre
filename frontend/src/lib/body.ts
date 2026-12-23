export type BodyKind = "empty" | "json" | "invalid-json" | "form" | "text" | "binary";

export interface DecodedBody {
  kind: BodyKind;
  rawText: string;
  formattedText: string;
  formPairs: [string, string][];
  hexPreview: string;
  byteLength: number;
  base64: string;
}

function decodeBase64Bytes(bodyBase64: string): Uint8Array | null {
  try {
    const binary = atob(bodyBase64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

export function encodeTextToBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function toHexPreview(bytes: Uint8Array, maxBytes = 256): string {
  const slice = bytes.subarray(0, maxBytes);
  const lines: string[] = [];
  for (let offset = 0; offset < slice.length; offset += 16) {
    const row = slice.subarray(offset, offset + 16);
    const hex = Array.from(row, (b) => b.toString(16).padStart(2, "0")).join(" ");
    const ascii = Array.from(row, (b) => (b >= 32 && b <= 126 ? String.fromCharCode(b) : ".")).join("");
    lines.push(`${offset.toString(16).padStart(8, "0")}  ${hex.padEnd(47, " ")}  ${ascii}`);
  }
  if (bytes.length > maxBytes) {
    lines.push(`... (${bytes.length - maxBytes} more bytes)`);
  }
  return lines.join("\n");
}

function isLikelyJson(text: string, contentType: string | null): boolean {
  const ct = (contentType ?? "").toLowerCase();
  if (ct.includes("json")) return true;
  const trimmed = text.trim();
  return trimmed.startsWith("{") || trimmed.startsWith("[");
}

function isLikelyBinary(bytes: Uint8Array, text: string): boolean {
  if (text.includes("\u0000")) return true;
  const sampleLength = Math.min(bytes.length, 512);
  let controlCount = 0;
  for (let i = 0; i < sampleLength; i += 1) {
    const b = bytes[i];
    if (b < 32 && b !== 9 && b !== 10 && b !== 13) controlCount += 1;
  }
  return sampleLength > 0 && controlCount / sampleLength > 0.1;
}

export function decodeBody(bodyBase64: string, contentType: string | null = null): DecodedBody {
  if (!bodyBase64) {
    return {
      kind: "empty",
      rawText: "",
      formattedText: "",
      formPairs: [],
      hexPreview: "",
      byteLength: 0,
      base64: "",
    };
  }

  const bytes = decodeBase64Bytes(bodyBase64);
  if (!bytes) {
    return {
      kind: "binary",
      rawText: bodyBase64,
      formattedText: bodyBase64,
      formPairs: [],
      hexPreview: bodyBase64,
      byteLength: 0,
      base64: bodyBase64,
    };
  }

  if (bytes.length === 0) {
    return {
      kind: "empty",
      rawText: "",
      formattedText: "",
      formPairs: [],
      hexPreview: "",
      byteLength: 0,
      base64: bodyBase64,
    };
  }

  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return {
      kind: "binary",
      rawText: "",
      formattedText: "",
      formPairs: [],
      hexPreview: toHexPreview(bytes),
      byteLength: bytes.length,
      base64: bodyBase64,
    };
  }

  if (isLikelyBinary(bytes, text)) {
    return {
      kind: "binary",
      rawText: "",
      formattedText: "",
      formPairs: [],
      hexPreview: toHexPreview(bytes),
      byteLength: bytes.length,
      base64: bodyBase64,
    };
  }

  const ct = (contentType ?? "").toLowerCase();

  if (isLikelyJson(text, contentType)) {
    try {
      const parsed: unknown = JSON.parse(text);
      return {
        kind: "json",
        rawText: text,
        formattedText: JSON.stringify(parsed, null, 2),
        formPairs: [],
        hexPreview: "",
        byteLength: bytes.length,
        base64: bodyBase64,
      };
    } catch {
      if (ct.includes("json")) {
        return {
          kind: "invalid-json",
          rawText: text,
          formattedText: text,
          formPairs: [],
          hexPreview: "",
          byteLength: bytes.length,
          base64: bodyBase64,
        };
      }
    }
  }

  if (ct.includes("application/x-www-form-urlencoded")) {
    const params = new URLSearchParams(text);
    return {
      kind: "form",
      rawText: text,
      formattedText: text,
      formPairs: Array.from(params.entries()),
      hexPreview: "",
      byteLength: bytes.length,
      base64: bodyBase64,
    };
  }

  return {
    kind: "text",
    rawText: text,
    formattedText: text,
    formPairs: [],
    hexPreview: "",
    byteLength: bytes.length,
    base64: bodyBase64,
  };
}

export function getHeaderValue(headers: Record<string, string>, name: string): string | null {
  const lower = name.toLowerCase();
  for (const [k, v] of Object.entries(headers)) {
    if (k.toLowerCase() === lower) return v;
  }
  return null;
}

const HOP_BY_HOP = new Set([
  "connection",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
  "host",
  "content-length",
]);

/** Mirrors backend app/replay.py header filtering for replay pre-fill UX. */
export function filterReplayHeaders(headers: Record<string, string>): Record<string, string> {
  const connection = getHeaderValue(headers, "connection") ?? "";
  const named = new Set(
    connection
      .split(",")
      .map((item) => item.trim().toLowerCase())
      .filter(Boolean),
  );
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(headers)) {
    const lower = key.toLowerCase();
    if (!HOP_BY_HOP.has(lower) && !named.has(lower)) {
      out[key] = value;
    }
  }
  return out;
}
