import { ArrowRight, Loader2, Plus } from "lucide-react";
import { type FormEvent, useState } from "react";

interface EmptyWorkspaceProps {
  creatingHook: boolean;
  onCreateHook: () => void;
  onLoadHook: (hookId: string) => void;
}

const ENDPOINT_LINES: { method: string; path: string; note: string; color: string }[] = [
  { method: "POST", path: "/api/hooks", note: "# create endpoint", color: "var(--syntax-keyword)" },
  { method: "ANY", path: "/hook/{hook_id}", note: "# capture request", color: "var(--syntax-constant)" },
  { method: "GET", path: "/api/hooks/{hook_id}/events", note: "# live SSE stream", color: "var(--syntax-boolean)" },
  { method: "POST", path: "/api/requests/{id}/replay", note: "# replay via HTTPX", color: "var(--syntax-type)" },
];

export function EmptyWorkspace({
  creatingHook,
  onCreateHook,
  onLoadHook,
}: EmptyWorkspaceProps) {
  const [hookIdInput, setHookIdInput] = useState("");
  const [error, setError] = useState<string | null>(null);

  const handleLoad = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = hookIdInput.trim();
    if (!trimmed) {
      setError("Paste a hook ID to open it.");
      return;
    }
    setError(null);
    onLoadHook(trimmed);
  };

  return (
    <div className="surface-grid-ivory relative flex flex-1 overflow-y-auto">
      {/* Subtle geometric copper/olive pixel accents echoing Convex's grid motif */}
      <div className="pointer-events-none absolute right-8 top-8 hidden gap-1 lg:grid lg:grid-cols-3" aria-hidden="true">
        <span className="h-2.5 w-2.5 bg-ink-black" />
        <span className="h-2.5 w-2.5 bg-transparent" />
        <span className="h-2.5 w-2.5 bg-copper" />
        <span className="h-2.5 w-2.5 bg-transparent" />
        <span className="h-2.5 w-2.5 bg-ink-black" />
        <span className="h-2.5 w-2.5 bg-transparent" />
        <span className="h-2.5 w-2.5 bg-ember-orange" />
        <span className="h-2.5 w-2.5 bg-transparent" />
        <span className="h-2.5 w-2.5 bg-ink-black" />
      </div>

      <div className="mx-auto grid w-full max-w-[1160px] grid-cols-1 items-center gap-10 px-6 py-10 sm:px-10 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] lg:gap-14 lg:py-12">
        {/* Left editorial column */}
        <div className="space-y-6">
          <div className="inline-flex items-center gap-2 rounded-[4px] border border-warm-border bg-paper-bright px-2.5 py-1 text-[10px] font-medium uppercase leading-none tracking-[0.06em] text-olive-deep">
            <span className="h-1.5 w-1.5 rounded-full bg-ember-orange" aria-hidden="true" />
            Webhook Inspector & Replayer
          </div>

          <h1 className="text-[38px] font-bold leading-[1.06] tracking-[-0.035em] text-ink-black sm:text-[46px]">
            Capture, inspect, and replay live HTTP traffic.
          </h1>

          <p className="max-w-[440px] text-[16px] leading-[1.55] text-slate-text">
            Spin up a disposable webhook endpoint, stream incoming requests in real time over SSE,
            and inspect headers, query parameters, and payloads inside a dedicated editor.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={onCreateHook}
              disabled={creatingHook}
              className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-ember-solid px-6 py-3 text-[15px] font-semibold leading-none text-paper-bright transition-colors hover:bg-ember-solid-hover disabled:cursor-not-allowed disabled:opacity-65"
            >
              {creatingHook ? (
                <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2} />
              ) : (
                <Plus className="h-4 w-4" strokeWidth={2.25} />
              )}
              {creatingHook ? "Creating..." : "Create hook"}
            </button>

            <form
              onSubmit={handleLoad}
              className="flex min-w-[230px] flex-1 items-center gap-1.5 rounded-full border border-warm-border bg-paper-bright py-1 pl-3.5 pr-1 max-w-[290px] transition-colors focus-within:border-ink-black"
            >
              <input
                id="empty-workspace-hook-id"
                name="empty-workspace-hook-id"
                type="text"
                value={hookIdInput}
                onChange={(e) => {
                  setHookIdInput(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="Open existing hook ID"
                aria-label="Open existing hook ID"
                className="min-w-0 flex-1 bg-transparent font-mono text-[12px] text-ink-black placeholder:font-sans placeholder:text-fog-text focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1 rounded-full bg-ink-black px-3 text-[12px] font-medium text-cream-surface transition-colors hover:bg-olive-surface"
              >
                Open
                <ArrowRight className="h-3 w-3" strokeWidth={2} />
              </button>
            </form>
          </div>
          {error && <p className="text-[12px] font-medium text-ember-solid">{error}</p>}

          {/* Crisp technical ledger strip */}
          <div className="grid grid-cols-3 gap-4 border-warm-border/70 pt-5">
            <div>
              <div className="font-mono text-[14px] font-medium text-ink-black">24h</div>
              <div className="mt-0.5 text-[11px] uppercase tracking-[0.05em] text-slate-text">
                Redis TTL
              </div>
            </div>
            <div>
              <div className="font-mono text-[14px] font-medium text-ink-black">100 req</div>
              <div className="mt-0.5 text-[11px] uppercase tracking-[0.05em] text-slate-text">
                Per hook
              </div>
            </div>
            <div>
              <div className="font-mono text-[14px] font-medium text-ink-black">1 MiB</div>
              <div className="mt-0.5 text-[11px] uppercase tracking-[0.05em] text-slate-text">
                Body limit
              </div>
            </div>
          </div>
        </div>

        {/* Right copper-bezeled obsidian IDE preview of the real FastAPI contract */}
        <div className="bezel-copper overflow-hidden rounded-[14px] bg-obsidian text-cream-surface">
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
            <span className="font-mono text-[10px] uppercase tracking-[0.05em] text-ash-text">
              FastAPI backend
            </span>
          </div>

          {/* Code body */}
          <div className="divide-y divide-graphite-border/70 p-4 font-mono text-[13px] leading-[1.55]">
            {ENDPOINT_LINES.map((line, index) => (
              <div key={line.path} className="flex items-baseline gap-3 py-2 first:pt-1 last:pb-1">
                <span className="w-5 shrink-0 select-none text-right text-[11px] text-ash-text tabular-nums">
                  {index + 1}
                </span>
                <span
                  className="w-12 shrink-0 font-medium"
                  style={{ color: line.color }}
                >
                  {line.method}
                </span>
                <span className="min-w-0 flex-1 truncate text-[#e6e1d4]">{line.path}</span>
                <span className="hidden shrink-0 text-[11px] text-ash-text sm:inline">
                  {line.note}
                </span>
              </div>
            ))}
          </div>

          {/* Subtle diagonal-hatched lower pane echoing Convex's hero IDE */}
          {/* <div className="surface-hatch-dark flex items-center justify-between border-t border-graphite-border px-4 py-4">
            <div className="space-y-1">
              <div className="font-mono text-[11px] uppercase tracking-[0.05em] text-copper-soft">
                How it works
              </div>
              <div className="text-[12px] text-ash-text">
                Requests persist to Redis before live SSE events push to open tabs.
              </div>
            </div>
            <span className="ml-4 hidden shrink-0 rounded-full border border-graphite-border bg-ink-black px-2.5 py-1 font-mono text-[10px] text-mint-green sm:inline-flex">
              no mock data
            </span>
          </div> */}
        </div>
      </div>
    </div >
  );
}
