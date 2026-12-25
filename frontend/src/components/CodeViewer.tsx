import { Check, Copy } from "lucide-react";
import { type ReactNode, useMemo, useState } from "react";
import { copyToClipboard } from "../lib/format";
import { highlightJson } from "../lib/jsonHighlight";

interface CodeViewerProps {
  label: string;
  content: string;
  language?: "json" | "text" | "shell" | "http";
  meta?: string;
  maxHeightClass?: string;
  showTrafficLights?: boolean;
  showLineNumbers?: boolean;
  headerActions?: ReactNode;
}

function renderHttpLine(line: string, lineIndex: number): ReactNode {
  const colonIdx = line.indexOf(":");
  if (colonIdx <= 0) {
    return line;
  }
  const key = line.slice(0, colonIdx);
  const value = line.slice(colonIdx + 1);
  return (
    <span key={lineIndex}>
      <span style={{ color: "var(--syntax-type)" }}>{key}</span>
      <span style={{ color: "var(--color-ash-text)" }}>:</span>
      <span style={{ color: "var(--syntax-default)" }}>{value}</span>
    </span>
  );
}

function renderShellLine(line: string, lineIndex: number): ReactNode {
  const trimmed = line.trimStart();
  if (trimmed.startsWith("#")) {
    return (
      <span key={lineIndex} style={{ color: "var(--syntax-comment)" }}>
        {line}
      </span>
    );
  }
  const leadingSpaces = line.slice(0, line.length - trimmed.length);
  const methodMatch = /^(curl|GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS|ANY)\s+(.+)$/.exec(trimmed);
  if (methodMatch) {
    return (
      <span key={lineIndex}>
        {leadingSpaces}
        <span style={{ color: "var(--syntax-keyword)" }}>{methodMatch[1]}</span>
        <span style={{ color: "var(--syntax-default)" }}>
          {trimmed.slice(methodMatch[1].length)}
        </span>
      </span>
    );
  }
  return (
    <span key={lineIndex} style={{ color: "var(--syntax-constant)" }}>
      {line}
    </span>
  );
}

export function CodeViewer({
  label,
  content,
  language = "text",
  meta,
  maxHeightClass = "max-h-[460px]",
  showTrafficLights = true,
  showLineNumbers = false,
  headerActions,
}: CodeViewerProps) {
  const [copied, setCopied] = useState(false);

  const lines = useMemo(() => content.split("\n"), [content]);

  const renderedBody = useMemo(() => {
    if (showLineNumbers) {
      return (
        <div className="min-w-0 flex-1">
          {lines.map((line, index) => (
            <div key={index} className="flex">
              <span
                className="mr-4 inline-block w-8 shrink-0 select-none border-r border-graphite-border/80 pr-3 text-right font-mono text-[12px] leading-[1.5] text-ash-text tabular-nums"
                aria-hidden="true"
              >
                {index + 1}
              </span>
              <span className="min-w-0 flex-1 whitespace-pre-wrap break-words font-mono text-[13px] leading-[1.5]">
                {language === "json"
                  ? highlightJson(line)
                  : language === "http"
                    ? renderHttpLine(line, index)
                    : language === "shell"
                      ? renderShellLine(line, index)
                      : line || " "}
              </span>
            </div>
          ))}
        </div>
      );
    }

    if (language === "json") return highlightJson(content);
    if (language === "http") {
      return lines.map((line, index) => (
        <div key={index} className="whitespace-pre-wrap break-words">
          {renderHttpLine(line, index)}
        </div>
      ));
    }
    if (language === "shell") {
      return lines.map((line, index) => (
        <div key={index} className="whitespace-pre-wrap break-words">
          {renderShellLine(line, index)}
        </div>
      ));
    }
    return content;
  }, [content, language, lines, showLineNumbers]);

  const handleCopy = async () => {
    const ok = await copyToClipboard(content);
    if (!ok) return;
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div className="overflow-hidden rounded-[10px] border border-graphite-border bg-ink-black text-[#e6e1d4]">
      <div className="flex h-9 items-center justify-between gap-3 border-b border-graphite-border bg-charcoal-surface px-3">
        <div className="flex min-w-0 items-center gap-2.5">
          {showTrafficLights && (
            <div className="flex shrink-0 items-center gap-1.5" aria-hidden="true">
              <span className="h-2 w-2 rounded-full bg-hot-pink" />
              <span className="h-2 w-2 rounded-full bg-canary-yellow" />
              <span className="h-2 w-2 rounded-full bg-mint-green" />
            </div>
          )}
          <span className="truncate font-mono text-[12px] text-copper-soft">{label}</span>
          {meta && (
            <span className="hidden shrink-0 rounded-[4px] border border-graphite-border bg-ink-black px-1.5 py-0.5 font-mono text-[10px] leading-none text-ash-text sm:inline-block">
              {meta}
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {headerActions}
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-graphite-border bg-obsidian px-2.5 py-1 font-sans text-[11px] font-medium leading-none text-cream-surface transition-colors hover:border-copper/70 hover:text-paper-bright"
            title="Copy content"
          >
            {copied ? (
              <>
                <Check className="h-3 w-3 text-mint-green" strokeWidth={2} />
                Copied
              </>
            ) : (
              <>
                <Copy className="h-3 w-3 text-ash-text" strokeWidth={1.5} />
                Copy
              </>
            )}
          </button>
        </div>
      </div>

      <pre
        className={[
          "scroll-dark overflow-auto px-4 py-3.5 font-mono text-[13px] leading-[1.5] whitespace-pre-wrap break-words select-text",
          maxHeightClass,
        ].join(" ")}
      >
        <code>{renderedBody}</code>
      </pre>
    </div>
  );
}
