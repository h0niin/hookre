import type { ReactNode } from "react";

/**
 * Lightweight tokenizer for pretty-printed JSON using the Convex dark-editor syntax palette:
 * - Keys: Iris Violet (#948ae3)
 * - Strings: Canary Yellow (#f8e67a)
 * - Booleans / null: Mint Green (#7bd88f)
 * - Numbers: Hot Pink (#fc618d)
 * - Punctuation: Ash Text (#a9a9ac)
 * - Default text: #d7d7d7
 */
const JSON_TOKEN_REGEX =
  /("(?:\\u[a-fA-F0-9]{4}|\\[^u]|[^\\"])*"(\s*:)?|\b(?:true|false|null)\b|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|[{}\[\],:])/g;

export function highlightJson(jsonText: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  let lastIndex = 0;
  let keyCounter = 0;

  for (const match of jsonText.matchAll(JSON_TOKEN_REGEX)) {
    const start = match.index ?? 0;
    if (start > lastIndex) {
      nodes.push(jsonText.slice(lastIndex, start));
    }

    const token = match[0];
    let color = "var(--syntax-default)";

    if (token.startsWith('"')) {
      if (match[2]) {
        color = "var(--syntax-type)";
      } else {
        color = "var(--syntax-constant)";
      }
    } else if (token === "true" || token === "false" || token === "null") {
      color = "var(--syntax-boolean)";
    } else if (/^[{}\[\],:]$/.test(token)) {
      color = "var(--color-ash-text)";
    } else {
      color = "var(--syntax-keyword)";
    }

    nodes.push(
      <span key={keyCounter++} style={{ color }}>
        {token}
      </span>,
    );
    lastIndex = start + token.length;
  }

  if (lastIndex < jsonText.length) {
    nodes.push(jsonText.slice(lastIndex));
  }

  return nodes;
}
