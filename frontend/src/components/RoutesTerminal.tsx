import { Check, Copy, RotateCcw } from "lucide-react";
import { useEffect, useState } from "react";
import { copyToClipboard } from "../lib/format";

interface RouteEntry {
  method: string;
  path: string;
  status: string;
  note: string;
  color: string;
}

const ROUTES: RouteEntry[] = [
  {
    method: "POST",
    path: "/api/hooks",
    status: "201",
    note: "# create endpoint",
    color: "var(--syntax-keyword)",
  },
  {
    method: "ANY",
    path: "/hook/{hook_id}",
    status: "200",
    note: "# capture request",
    color: "var(--syntax-constant)",
  },
  {
    method: "GET",
    path: "/api/hooks/{hook_id}/events",
    status: "SSE",
    note: "# live stream",
    color: "var(--syntax-boolean)",
  },
  {
    method: "POST",
    path: "/api/requests/{id}/replay",
    status: "200",
    note: "# replay via HTTPX",
    color: "var(--syntax-type)",
  },
];

const STEP_DELAY_MS = 260;

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function RoutesTerminal() {
  const [visibleCount, setVisibleCount] = useState(() =>
    prefersReducedMotion() ? ROUTES.length : 0,
  );
  const [runKey, setRunKey] = useState(0);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);

  useEffect(() => {
    if (prefersReducedMotion()) {
      setVisibleCount(ROUTES.length);
      return;
    }

    setVisibleCount(0);
    const timers = ROUTES.map((_, idx) =>
      window.setTimeout(() => {
        setVisibleCount((prev) => Math.max(prev, idx + 1));
      }, (idx + 1) * STEP_DELAY_MS),
    );

    return () => {
      for (const timer of timers) window.clearTimeout(timer);
    };
  }, [runKey]);

  const isDone = visibleCount >= ROUTES.length;

  const handleReplay = () => {
    setCopiedIndex(null);
    setRunKey((prev) => prev + 1);
  };

  const handleFinishNow = () => {
    if (!isDone) setVisibleCount(ROUTES.length);
  };

  const handleCopy = async (entry: RouteEntry, index: number) => {
    const ok = await copyToClipboard(`${entry.method} ${entry.path}`);
    if (!ok) return;
    setCopiedIndex(index);
    window.setTimeout(() => {
      setCopiedIndex((curr) => (curr === index ? null : curr));
    }, 1400);
  };

  return (
    <div
      className="bezel-copper overflow-hidden rounded-[14px] bg-obsidian text-cream-surface"
      onClick={handleFinishNow}
    >
      {/* File tab strip */}
      <div className="flex h-10 items-center justify-between border-b border-graphite-border bg-charcoal-surface px-3.5">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5" aria-hidden="true">
            <span className="h-2.5 w-2.5 rounded-full bg-hot-pink" />
            <span className="h-2.5 w-2.5 rounded-full bg-canary-yellow" />
            <span className="h-2.5 w-2.5 rounded-full bg-mint-green" />
          </div>
          <span className="rounded-[4px] border border-graphite-border bg-obsidian px-2 py-0.5 font-mono text-[11px] text-copper-soft">
            routes.http
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className="font-mono text-caption uppercase tracking-wider text-ash-text">
            FastAPI backend
          </span>
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              handleReplay();
            }}
            className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-[4px] border border-transparent text-ash-text transition-colors hover:border-graphite-border hover:bg-obsidian hover:text-cream-surface"
            title="Replay animation"
            aria-label="Replay routes animation"
          >
            <RotateCcw className="h-3 w-3" strokeWidth={1.75} />
          </button>
        </div>
      </div>

      {/* Animated route lines */}
      <div className="divide-y divide-graphite-border/70 p-4 font-mono text-[13px] leading-[1.55]">
        {ROUTES.map((line, index) => {
          const isVisible = index < visibleCount;
          const isActiveLine = !isDone && index === visibleCount - 1;
          return (
            <div
              key={line.path}
              style={{
                transitionDuration: "280ms",
                transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
              }}
              className={[
                "group relative -mx-2 flex items-center gap-3 rounded-[6px] px-2 py-2.5 first:pt-2 last:pb-2 transition-all",
                isVisible ? "translate-y-0 opacity-100" : "translate-y-1.5 opacity-0",
                "hover:bg-charcoal-surface/65",
              ].join(" ")}
            >
              <span
                className="pointer-events-none absolute bottom-1.5 left-0 top-1.5 w-[2px] rounded-r bg-copper opacity-0 transition-opacity group-hover:opacity-100"
                aria-hidden="true"
              />
              <span className="w-5 shrink-0 select-none text-right text-[11px] text-ash-text tabular-nums">
                {index + 1}
              </span>
              <span
                className="w-12 shrink-0 font-medium"
                style={{ color: line.color }}
              >
                {line.method}
              </span>
              <span className="min-w-0 flex-1 truncate text-[#e6e1d4]">
                {line.path}
                {isActiveLine && (
                  <span
                    className="ml-1 inline-block h-[13px] w-[7px] translate-y-[2px] bg-copper animate-pulse"
                    aria-hidden="true"
                  />
                )}
              </span>
              <span className="hidden shrink-0 text-[11px] text-ash-text sm:inline">
                {line.note}
              </span>
              <span
                className={[
                  "shrink-0 rounded-[4px] border px-1.5 py-0.5 text-[10px] leading-none tabular-nums transition-opacity duration-300",
                  isVisible ? "opacity-100" : "opacity-0",
                  line.status === "SSE"
                    ? "border-mint-green/40 bg-moss/60 text-mint-green"
                    : "border-graphite-border bg-ink-black text-copper-soft",
                ].join(" ")}
              >
                {line.status}
              </span>
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  void handleCopy(line, index);
                }}
                className="inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-[4px] text-ash-text opacity-0 transition-opacity hover:bg-obsidian hover:text-paper-bright focus-visible:opacity-100 group-hover:opacity-100"
                title={`Copy ${line.method} ${line.path}`}
                aria-label={`Copy ${line.method} ${line.path}`}
              >
                {copiedIndex === index ? (
                  <Check className="h-3 w-3 text-mint-green" strokeWidth={2.25} />
                ) : (
                  <Copy className="h-3 w-3" strokeWidth={1.5} />
                )}
              </button>
            </div>
          );
        })}
      </div>

      {/* Subtle footer status prompt with live cursor */}
      <div className="flex items-center justify-between border-t border-graphite-border bg-charcoal-surface/45 px-4 py-2 font-mono text-[11px] text-ash-text">
        <div className="flex items-center gap-2">
          <span className="text-copper select-none">&gt;</span>
          <span>{isDone ? "4 routes ready · waiting for hook" : "loading routes..."}</span>
          {isDone && (
            <span
              className="inline-block h-[11px] w-[6px] bg-copper animate-pulse"
              aria-hidden="true"
            />
          )}
        </div>
        <span className="hidden text-[10px] uppercase tracking-[0.06em] text-fog-text sm:inline">
          Redis · SSE · HTTPX
        </span>
      </div>
    </div>
  );
}
