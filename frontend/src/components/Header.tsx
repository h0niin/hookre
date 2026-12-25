import { Menu } from "lucide-react";
import type { ConnectionState } from "../types/webhook";

interface HeaderProps {
  connectionState: ConnectionState;
  activeHookId: string | null;
  onOpenSidebar: () => void;
}

const CONNECTION_META: Record<
  ConnectionState,
  { label: string; shortLabel: string; dotClass: string; pillClass: string }
> = {
  idle: {
    label: "SSE idle",
    shortLabel: "Idle",
    dotClass: "bg-ash-text",
    pillClass: "border-warm-border bg-paper-white text-slate-text",
  },
  connecting: {
    label: "Connecting stream",
    shortLabel: "Sync",
    dotClass: "bg-signal-blue",
    pillClass: "border-olive-border bg-olive-surface text-cream-surface",
  },
  connected: {
    label: "Live stream connected",
    shortLabel: "Live",
    dotClass: "bg-mint-green",
    pillClass: "border-ink-black bg-ink-black text-cream-surface",
  },
  disconnected: {
    label: "Reconnecting stream",
    shortLabel: "Retry",
    dotClass: "bg-ember-orange",
    pillClass: "border-ember-orange/60 bg-ember-orange/15 text-[#9c3715]",
  },
};

export function Header({ connectionState, activeHookId, onOpenSidebar }: HeaderProps) {
  const meta = CONNECTION_META[connectionState];

  return (
    <header className="flex h-[54px] shrink-0 items-center justify-between gap-4 border-b border-mist-divider bg-cream-surface px-4 lg:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenSidebar}
          className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-warm-border bg-paper-white text-ink-black transition-colors hover:bg-paper-bright lg:hidden"
          aria-label="Open hooks sidebar"
        >
          <Menu className="h-4 w-4" strokeWidth={1.75} />
        </button>

        <div className="flex min-w-0 items-center gap-2 text-[13px]">
          <span className="text-[10px] font-medium uppercase tracking-[0.06em] text-fog-text">
            Workspace
          </span>
          <span className="text-warm-border" aria-hidden="true">
            /
          </span>
          {activeHookId ? (
            <span className="truncate font-mono text-[13px] font-medium text-ink-black">
              hook:{activeHookId}
            </span>
          ) : (
            <span className="font-medium text-slate-text">New endpoint</span>
          )}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2.5">
        {/* <div className="hidden items-center gap-1.5 rounded-full border border-mist-divider bg-paper-white px-3 py-1 font-mono text-[11px] text-fog-text sm:inline-flex">
          <span className="h-1.5 w-1.5 rounded-full bg-copper" aria-hidden="true" />
          <span>24h TTL</span>
        </div> */}

        <div
          className={[
            "inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[12px] font-medium leading-none transition-colors",
            meta.pillClass,
          ].join(" ")}
          role="status"
          aria-live="polite"
        >
          <span
            className={["h-1.5 w-1.5 shrink-0 rounded-full", meta.dotClass].join(" ")}
            aria-hidden="true"
          />
          <span className="hidden sm:inline">{meta.label}</span>
          <span className="sm:hidden">{meta.shortLabel}</span>
        </div>
      </div>
    </header>
  );
}
