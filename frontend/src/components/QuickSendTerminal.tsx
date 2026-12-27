import { Check, Copy, RotateCcw } from "lucide-react";
import { type ReactNode, useEffect, useMemo, useState } from "react";
import { copyToClipboard } from "../lib/format";

interface QuickSendTerminalProps {
  label: string;
  content: string;
}

const STEP_DELAY_MS = 160;

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function renderShellLine(line: string): ReactNode {
  const trimmed = line.trimStart();
  const leadingSpaces = line.slice(0, line.length - trimmed.length);
  if (trimmed.startsWith("curl ")) {
    return (
      <>
        {leadingSpaces}
        <span style={{ color: "var(--syntax-keyword)" }}>curl</span>
        <span style={{ color: "var(--syntax-default)" }}>{trimmed.slice(4)}</span>
      </>
    );
  }
  return <span style={{ color: "var(--syntax-constant)" }}>{line}</span>;
}

export function QuickSendTerminal({ label, content }: QuickSendTerminalProps) {
  const lines = useMemo(() => content.split("\n"), [content]);
  const [visibleCount, setVisibleCount] = useState(() =>
    prefersReducedMotion() ? lines.length : 0,
  );
  const [runKey, setRunKey] = useState(0);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (prefersReducedMotion()) {
      setVisibleCount(lines.length);
      return;
    }

    setVisibleCount(0);
    const timers = lines.map((_, idx) =>
      window.setTimeout(() => {
        setVisibleCount((prev) => Math.max(prev, idx + 1));
      }, (idx + 1) * STEP_DELAY_MS),
    );

    return () => {
      for (const timer of timers) window.clearTimeout(timer);
    };
  }, [content, lines, runKey]);

  const isDone = visibleCount >= lines.length;

  const handleCopy = async () => {
    const ok = await copyToClipboard(content);
    if (!ok) return;
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div
      className="overflow-hidden rounded-[10px] border border-graphite-border bg-ink-black text-[#e6e1d4]"
      onClick={() => {
        if (!isDone) setVisibleCount(lines.length);
      }}
    >
      <div className="flex h-9 items-center justify-between gap-3 border-b border-graphite-border bg-charcoal-surface px-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex shrink-0 items-center gap-1.5" aria-hidden="true">
            <span className="h-2 w-2 rounded-full bg-hot-pink" />
            <span className="h-2 w-2 rounded-full bg-canary-yellow" />
            <span className="h-2 w-2 rounded-full bg-mint-green" />
          </div>
          <span className="truncate font-mono text-[12px] text-copper-soft">{label}</span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              setRunKey((prev) => prev + 1);
            }}
            className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-[4px] border border-transparent text-ash-text transition-colors hover:border-graphite-border hover:bg-obsidian hover:text-cream-surface"
            title="Replay animation"
            aria-label="Replay quick send animation"
          >
            <RotateCcw className="h-3 w-3" strokeWidth={1.75} />
          </button>

          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              void handleCopy();
            }}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-graphite-border bg-obsidian px-2.5 py-1 font-sans text-[11px] font-medium leading-none text-cream-surface transition-colors hover:border-copper/70 hover:text-paper-bright"
            title="Copy command"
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

      <pre className="scroll-dark max-h-[180px] overflow-auto px-4 py-3 font-mono text-[13px] leading-[1.5] whitespace-pre-wrap break-words select-text">
        <code>
          {lines.map((line, index) => {
            const isVisible = index < visibleCount;
            const isActiveLine = !isDone && index === visibleCount - 1;
            return (
              <div
                key={`${index}-${line}`}
                style={{
                  transitionDuration: "240ms",
                  transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
                }}
                className={[
                  "transition-all",
                  isVisible ? "translate-y-0 opacity-100" : "translate-y-1 opacity-0",
                ].join(" ")}
              >
                {renderShellLine(line)}
                {isActiveLine && (
                  <span
                    className="ml-1 inline-block h-[13px] w-[7px] translate-y-[2px] bg-copper animate-pulse"
                    aria-hidden="true"
                  />
                )}
              </div>
            );
          })}
        </code>
      </pre>
    </div>
  );
}
