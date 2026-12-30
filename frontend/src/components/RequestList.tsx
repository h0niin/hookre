import { AlertCircle, RefreshCw, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { requestMatchesFilters, requestMatchesSearch } from "../lib/filters";
import { formatBytes, formatContentTypeShort, formatShortTime } from "../lib/format";
import type { CapturedRequest, RequestFilters } from "../types/webhook";
import { MethodBadge } from "./MethodBadge";
import KineticGrid from "./ui/kinetic-grid";
import { ShinyButton } from "./ui/shiny-button";

interface RequestListProps {
  requests: CapturedRequest[];
  selectedRequestId: string | null;
  loading: boolean;
  error: string | null;
  notFound: boolean;
  sseConnected: boolean;
  onSelectRequest: (requestId: string) => void;
  onRefresh: () => void;
  onCreateHook: () => void;
}

export function RequestList({
  requests,
  selectedRequestId,
  loading,
  error,
  notFound,
  sseConnected,
  onSelectRequest,
  onRefresh,
  onCreateHook,
}: RequestListProps) {
  const [query, setQuery] = useState("");
  const [filterMethod, setFilterMethod] = useState("ALL");

  const availableMethods = useMemo(() => {
    const set = new Set<string>();
    for (const item of requests) set.add(item.method.toUpperCase());
    if (filterMethod !== "ALL") set.add(filterMethod);
    return ["ALL", ...Array.from(set).sort()];
  }, [requests, filterMethod]);

  const filtered = useMemo(() => {
    const filters: RequestFilters = {
      method: filterMethod,
    };
    return requests.filter(
      (item) => requestMatchesFilters(item, filters) && requestMatchesSearch(item, query),
    );
  }, [requests, query, filterMethod]);

  return (
    <section
      className="flex min-h-0 flex-col overflow-hidden bg-paper-white"
      aria-label="Request history"
    >
      {/* Log toolbar */}
      <div className="shrink-0 space-y-2.5 border-b border-mist-divider bg-cream-surface px-3.5 py-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="text-[12px] font-bold uppercase tracking-[0.06em] text-ink-black">
              Request Log
            </h2>
            <span className="rounded-full border border-warm-border bg-paper-bright px-2 py-0.5 font-mono text-[10px] font-medium leading-none text-olive-deep tabular-nums">
              {filtered.length}
              {filtered.length !== requests.length ? `/${requests.length}` : ""}
            </span>
          </div>

          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-warm-border bg-paper-bright text-slate-text transition-colors hover:border-ink-black hover:text-ink-black disabled:cursor-not-allowed disabled:opacity-50"
            title="Refresh request history"
            aria-label="Refresh request history"
          >
            <RefreshCw
              className={["h-3.5 w-3.5", loading ? "animate-spin" : ""].join(" ")}
              strokeWidth={1.75}
            />
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5 items-end">
          <div className="relative min-w-[200px] flex-1">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-text"
              strokeWidth={1.5}
            />
            <input
              id="request-history-search"
              name="request-history-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter path, query, body, ID..."
              aria-label="Filter requests"
              className="w-full rounded-[4px] border border-warm-border bg-paper-bright py-1.5 pl-8 pr-2 text-[12px] text-ink-black placeholder:text-ash-text focus:border-ink-black focus:outline-none"
            />
          </div>

          <select
            id="request-history-method"
            name="request-history-method"
            value={filterMethod}
            onChange={(e) => setFilterMethod(e.target.value)}
            aria-label="Filter by HTTP method"
            disabled={availableMethods.length <= 2}
            className="shrink-0 rounded-[4px] border border-warm-border bg-paper-bright px-2 py-1.5 font-mono text-[11px] font-medium text-ink-black focus:border-ink-black focus:outline-none"
          >
            {availableMethods.map((method) => (
              <option key={method} value={method}>
                {method}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Log body */}
      <div className="scroll-warm min-h-0 flex-1 overflow-y-auto">
        {loading && requests.length === 0 ? (
          <div
            className="divide-y divide-mist-divider"
            aria-busy="true"
            aria-label="Loading requests"
          >
            {[0, 1, 2, 3, 4].map((row) => (
              <div key={row} className="space-y-2 px-3.5 py-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="h-4 w-12 rounded-[4px] bg-cream-surface" />
                  <div className="h-3 w-14 rounded-[4px] bg-cream-surface" />
                </div>
                <div className="h-3.5 w-3/4 rounded-[4px] bg-cream-surface" />
              </div>
            ))}
          </div>
        ) : error ? (
          <KineticGrid className="h-full">
            <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
              <div className="flex h-9 w-9 items-center justify-center rounded-full border border-ember-orange/50 bg-ember-orange/15 text-ember-solid">
                <AlertCircle className="h-4 w-4" strokeWidth={1.75} />
              </div>
              <div className="space-y-1">
                <p className="text-[14px] font-bold text-ink-black">
                  {notFound ? "Hook not found" : "Could not load requests"}
                </p>
                <p className="max-w-[230px] text-[12px] leading-[1.45] text-slate-text">{error}</p>
              </div>
              {notFound ? (
                <ShinyButton
                  label="Create new hook"
                  onClick={onCreateHook}
                  size="sm"
                  fillColor="#141413"
                  labelColor="#fdfbf4"
                  accentColor="#e05e30"
                  accentSoftColor="#d7ab8f"
                />
              ) : (
                <button
                  type="button"
                  onClick={onRefresh}
                  className="cursor-pointer rounded-full border border-ink-black bg-paper-bright px-4 py-1.5 text-[13px] font-medium text-ink-black transition-colors hover:bg-cream-surface"
                >
                  Retry
                </button>
              )}
            </div>
          </KineticGrid>
        ) : requests.length === 0 ? (
          <KineticGrid className="h-full">
            <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-warm-border bg-paper-bright px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.06em] text-olive-deep">
                <span
                  className={[
                    "h-1.5 w-1.5 rounded-full",
                    sseConnected ? "bg-moss" : "bg-ember-orange",
                  ].join(" ")}
                  aria-hidden="true"
                />
                {sseConnected ? "Listening live" : "Awaiting traffic"}
              </span>
              <p className="mt-1 text-[15px] font-bold tracking-[-0.015em] text-ink-black">
                No requests captured yet
              </p>
              <p className="max-w-[230px] text-[12px] leading-[1.5] text-slate-text">
                Send any HTTP request to the endpoint URL above and it will stream right into this
                log.
              </p>
            </div>
          </KineticGrid>
        ) : filtered.length === 0 ? (
          <div className="p-6 text-center text-[13px] text-slate-text">
            No captured requests match your filter.
          </div>
        ) : (
          <ul
            className="divide-y divide-mist-divider"
            role="listbox"
            aria-label="Captured requests"
          >
            {filtered.map((item, index) => {
              const isSelected = item.id === selectedRequestId;
              const shortType = formatContentTypeShort(item.content_type);
              return (
                <li key={item.id} role="option" aria-selected={isSelected}>
                  <button
                    type="button"
                    onClick={() => onSelectRequest(item.id)}
                    className={[
                      "relative block w-full cursor-pointer px-3.5 py-3 text-left transition-colors",
                      isSelected
                        ? "bg-olive-surface text-paper-bright"
                        : index % 2 === 0
                          ? "bg-paper-white text-ink-black hover:bg-cream-surface"
                          : "bg-cream-surface/55 text-ink-black hover:bg-cream-surface",
                    ].join(" ")}
                  >
                    {isSelected && (
                      <span
                        className="absolute bottom-0 left-0 top-0 w-[3px] bg-copper"
                        aria-hidden="true"
                      />
                    )}
                    <div className="flex items-center justify-between gap-2">
                      <MethodBadge
                        method={item.method}
                        compact
                        tone={isSelected ? "inverted" : "light"}
                      />
                      <span
                        className={[
                          "font-mono text-[11px] tabular-nums",
                          isSelected ? "text-copper-soft" : "text-slate-text",
                        ].join(" ")}
                        title={item.timestamp}
                      >
                        {formatShortTime(item.timestamp)}
                      </span>
                    </div>

                    <div className="mt-2 flex min-w-0 items-baseline gap-1">
                      <span
                        className={[
                          "truncate font-mono text-[12px] font-medium",
                          isSelected ? "text-paper-bright" : "text-ink-black",
                        ].join(" ")}
                      >
                        {item.path}
                      </span>
                      {item.query && (
                        <span
                          className={[
                            "truncate font-mono text-[11px]",
                            isSelected ? "text-cream-surface/85" : "text-slate-text",
                          ].join(" ")}
                        >
                          ?{item.query}
                        </span>
                      )}
                    </div>

                    <div
                      className={[
                        "mt-1 flex items-center justify-between gap-2 text-[11px]",
                        isSelected ? "text-cream-surface/85" : "text-slate-text",
                      ].join(" ")}
                    >
                      <span className="truncate font-mono">{shortType}</span>
                      <span className="shrink-0 font-mono tabular-nums">
                        {formatBytes(item.body_size)}
                      </span>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
