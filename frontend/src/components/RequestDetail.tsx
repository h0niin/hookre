import { AlertCircle, Check, Copy, Play, Terminal } from "lucide-react";
import { type KeyboardEvent, useEffect, useMemo, useState } from "react";
import { decodeBody } from "../lib/body";
import {
  buildCurlSnippet,
  copyToClipboard,
  formatBytes,
  formatFullTimestamp,
} from "../lib/format";
import type { CapturedRequest } from "../types/webhook";
import { CodeViewer } from "./CodeViewer";
import { KeyValueTable } from "./KeyValueTable";
import { MethodBadge } from "./MethodBadge";
import { ReplayPanel } from "./ReplayPanel";

type DetailTab = "overview" | "body" | "headers" | "query" | "replay";
type BodyViewMode = "formatted" | "raw" | "base64";
type HeadersViewMode = "inspector" | "raw";

interface RequestDetailProps {
  record: CapturedRequest | null;
  loading: boolean;
  error: string | null;
  hasSelectedId: boolean;
}

const TABS: { id: DetailTab; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "body", label: "Body" },
  { id: "headers", label: "Headers" },
  { id: "query", label: "Query" },
  { id: "replay", label: "Replay" },
];

export function RequestDetail({ record, loading, error, hasSelectedId }: RequestDetailProps) {
  const [activeTab, setActiveTab] = useState<DetailTab>("overview");
  const [bodyMode, setBodyMode] = useState<BodyViewMode>("formatted");
  const [headersMode, setHeadersMode] = useState<HeadersViewMode>("inspector");
  const [copiedCurl, setCopiedCurl] = useState(false);

  const decoded = useMemo(
    () => (record ? decodeBody(record.body_base64, record.content_type) : null),
    [record],
  );

  // Reset per-request view modes when switching requests
  useEffect(() => {
    setBodyMode("formatted");
    setHeadersMode("inspector");
  }, [record?.id]);

  const rawHeadersText = useMemo(() => {
    if (!record) return "";
    return Object.entries(record.headers)
      .map(([k, v]) => `${k}: ${v}`)
      .join("\n");
  }, [record]);

  const handleTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    const delta = event.key === "ArrowRight" ? 1 : -1;
    const nextIndex = (index + delta + TABS.length) % TABS.length;
    setActiveTab(TABS[nextIndex].id);
  };

  const handleCopyCurl = async () => {
    if (!record) return;
    const ok = await copyToClipboard(buildCurlSnippet(record));
    if (!ok) return;
    setCopiedCurl(true);
    window.setTimeout(() => setCopiedCurl(false), 1600);
  };

  if (!hasSelectedId) {
    return (
      <section className="surface-hatch-dark flex min-h-[340px] flex-col items-center justify-center p-8 text-center text-cream-surface lg:min-h-0">
        <div className="max-w-[380px] space-y-3">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-graphite-border bg-obsidian px-3 py-1 font-mono text-[10px] uppercase tracking-[0.06em] text-copper-soft">
            Request inspector
          </div>
          <h2 className="text-[20px] font-bold tracking-[-0.02em] text-paper-bright">
            Select a captured request
          </h2>
          <p className="text-[14px] leading-[1.55] text-ash-text">
            Pick an entry from the request log to inspect its metadata, headers, query parameters,
            formatted body, or replay it to another URL.
          </p>
        </div>
      </section>
    );
  }

  if (loading && !record) {
    return (
      <section
        className="flex min-h-[340px] flex-col gap-4 bg-obsidian p-6 lg:min-h-0"
        aria-busy="true"
        aria-label="Loading request details"
      >
        <div className="h-6 w-52 rounded-[4px] bg-charcoal-surface" />
        <div className="h-9 w-full rounded-[6px] bg-charcoal-surface" />
        <div className="h-56 w-full rounded-[10px] bg-ink-black" />
      </section>
    );
  }

  if (error || !record || !decoded) {
    return (
      <section className="surface-hatch-dark flex min-h-[340px] flex-col items-center justify-center gap-2.5 p-8 text-center lg:min-h-0">
        <div className="flex h-10 w-10 items-center justify-center rounded-full border border-ember-orange/55 bg-ember-orange/20 text-[#ffb094]">
          <AlertCircle className="h-4 w-4" strokeWidth={1.75} />
        </div>
        <p className="text-[15px] font-bold text-paper-bright">Could not load request details</p>
        <p className="max-w-[340px] text-[13px] text-ash-text">{error ?? "Request unavailable."}</p>
      </section>
    );
  }

  const headerEntries = Object.entries(record.headers);
  const queryEntries = record.query_params ?? [];

  return (
    <section
      className="flex min-h-[460px] flex-col overflow-hidden bg-obsidian text-[#e6e1d4] lg:min-h-0"
      aria-label="Request details"
    >
      {/* IDE chrome header strip */}
      <div className="shrink-0 border-b border-graphite-border bg-charcoal-surface px-4 pt-3.5 sm:px-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="hidden items-center gap-1.5 sm:flex" aria-hidden="true">
                <span className="h-2.5 w-2.5 rounded-full bg-hot-pink" />
                <span className="h-2.5 w-2.5 rounded-full bg-canary-yellow" />
                <span className="h-2.5 w-2.5 rounded-full bg-mint-green" />
              </div>
              <MethodBadge method={record.method} tone="dark" />
              <h2 className="font-mono text-[14px] font-medium text-paper-bright break-all select-text">
                {record.path}
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-[11px] text-ash-text">
              <span className="tabular-nums">{formatFullTimestamp(record.timestamp)}</span>
              <span className="text-fog-text">·</span>
              <span className="tabular-nums text-copper-soft">{formatBytes(record.body_size)}</span>
              <span className="text-fog-text">·</span>
              <span className="max-w-[260px] truncate">
                {record.content_type || "no content-type"}
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopyCurl()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-graphite-border bg-obsidian px-3 py-1.5 text-[12px] font-medium leading-none text-cream-surface transition-colors hover:border-copper/70 hover:text-paper-bright"
            >
              {copiedCurl ? (
                <>
                  <Check className="h-3.5 w-3.5 text-mint-green" strokeWidth={2} />
                  Copied cURL
                </>
              ) : (
                <>
                  <Terminal className="h-3.5 w-3.5 text-ash-text" strokeWidth={1.5} />
                  Copy cURL
                </>
              )}
            </button>

            {activeTab !== "replay" && (
              <button
                type="button"
                onClick={() => setActiveTab("replay")}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-ember-orange px-3.5 py-1.5 text-[12px] font-semibold leading-none text-paper-bright transition-colors hover:bg-ember-hover"
              >
                <Play className="h-3 w-3" strokeWidth={2.25} />
                Replay
              </button>
            )}
          </div>
        </div>

        {/* IDE file-tab bar with warm copper active underline */}
        <div
          className="mt-3.5 flex items-center gap-1 overflow-x-auto"
          role="tablist"
          aria-label="Request inspection tabs"
        >
          {TABS.map((tab, index) => {
            const isActive = activeTab === tab.id;
            const count =
              tab.id === "headers"
                ? headerEntries.length
                : tab.id === "query"
                  ? queryEntries.length
                  : null;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                id={`tab-${tab.id}`}
                aria-selected={isActive}
                aria-controls={`panel-${tab.id}`}
                tabIndex={isActive ? 0 : -1}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, index)}
                className={[
                  "relative inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-t-[6px] px-3.5 py-2 text-[13px] font-medium leading-none transition-colors",
                  isActive
                    ? "bg-obsidian text-paper-bright"
                    : "text-ash-text hover:bg-obsidian/45 hover:text-cream-surface",
                ].join(" ")}
              >
                <span>{tab.label}</span>
                {count !== null && (
                  <span
                    className={[
                      "rounded-full px-1.5 py-0.5 font-mono text-[10px] leading-none tabular-nums",
                      isActive
                        ? "bg-copper/25 text-copper-soft"
                        : "bg-ink-black text-ash-text",
                    ].join(" ")}
                  >
                    {count}
                  </span>
                )}
                {isActive && (
                  <span
                    className="absolute bottom-0 left-0 right-0 h-[2px] bg-copper"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab content on warm obsidian canvas */}
      <div
        id={`panel-${activeTab}`}
        role="tabpanel"
        aria-labelledby={`tab-${activeTab}`}
        className="scroll-dark flex-1 overflow-y-auto p-4 sm:p-5"
      >
        {activeTab === "overview" && (
          <div className="space-y-5">
            {/* Dark hairline ledger metadata grid */}
            <div className="overflow-hidden rounded-[10px] border border-graphite-border bg-ink-black">
              <div className="grid grid-cols-1 divide-y divide-graphite-border/80 sm:grid-cols-2 sm:divide-y-0">
                <LedgerCell label="Request ID" value={record.id} copyable borderBottom />
                <LedgerCell
                  label="Hook ID"
                  value={record.hook_id}
                  copyable
                  borderBottom
                  borderLeft
                />
                <LedgerCell label="Method" value={record.method} borderBottom />
                <LedgerCell
                  label="Body Size"
                  value={formatBytes(record.body_size)}
                  borderBottom
                  borderLeft
                />
                <LedgerCell label="Timestamp (UTC)" value={record.timestamp} borderBottom />
                <LedgerCell
                  label="Content-Type"
                  value={record.content_type || "(none)"}
                  borderBottom
                  borderLeft
                />
                <LedgerCell label="Full URL" value={record.url} fullWidth copyable borderBottom />
                <LedgerCell label="Path" value={record.path} />
                <LedgerCell label="Query String" value={record.query || "(none)"} borderLeft />
              </div>
            </div>

            {decoded.kind !== "empty" && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="font-mono text-[10px] font-medium uppercase tracking-[0.06em] text-copper-soft">
                    Payload Preview
                  </h3>
                  <button
                    type="button"
                    onClick={() => setActiveTab("body")}
                    className="cursor-pointer text-[12px] font-medium text-cream-surface underline decoration-copper underline-offset-2 transition-colors hover:text-paper-bright"
                  >
                    Open full body editor
                  </button>
                </div>
                {decoded.kind === "binary" ? (
                  <CodeViewer
                    label="body.bin (hex)"
                    content={decoded.hexPreview}
                    meta={formatBytes(record.body_size)}
                    maxHeightClass="max-h-[220px]"
                  />
                ) : (
                  <CodeViewer
                    label={decoded.kind === "json" ? "payload.json" : "payload.txt"}
                    content={decoded.kind === "json" ? decoded.formattedText : decoded.rawText}
                    language={decoded.kind === "json" ? "json" : "text"}
                    meta={formatBytes(record.body_size)}
                    showLineNumbers
                    maxHeightClass="max-h-[260px]"
                  />
                )}
              </div>
            )}

            {headerEntries.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="font-mono text-[10px] font-medium uppercase tracking-[0.06em] text-copper-soft">
                    Headers Snapshot ({headerEntries.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() => setActiveTab("headers")}
                    className="cursor-pointer text-[12px] font-medium text-cream-surface underline decoration-copper underline-offset-2 transition-colors hover:text-paper-bright"
                  >
                    Inspect all headers
                  </button>
                </div>
                <CodeViewer
                  label="request.headers"
                  content={headerEntries
                    .slice(0, 8)
                    .map(([k, v]) => `${k}: ${v}`)
                    .join("\n")}
                  language="http"
                  meta={
                    headerEntries.length > 8
                      ? `${headerEntries.length - 8} more`
                      : `${headerEntries.length} total`
                  }
                  showTrafficLights={false}
                  maxHeightClass="max-h-[200px]"
                />
              </div>
            )}
          </div>
        )}

        {activeTab === "body" && (
          <div className="space-y-3">
            {decoded.kind === "empty" ? (
              <div className="surface-hatch-dark rounded-[10px] border border-dashed border-graphite-border px-4 py-12 text-center text-[14px] text-ash-text">
                This request did not include a body (0 B).
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 font-mono text-[12px]">
                    <span className="rounded-[4px] border border-copper/50 bg-copper/15 px-2 py-0.5 text-[10px] font-medium uppercase leading-none tracking-[0.06em] text-copper-soft">
                      {decoded.kind}
                    </span>
                    <span className="tabular-nums text-cream-surface">
                      {formatBytes(record.body_size)}
                    </span>
                    {record.content_type && (
                      <span className="text-ash-text">{record.content_type}</span>
                    )}
                  </div>

                  <div className="inline-flex rounded-full border border-graphite-border bg-ink-black p-0.5">
                    {(["formatted", "raw", "base64"] as BodyViewMode[]).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setBodyMode(mode)}
                        className={[
                          "cursor-pointer rounded-full px-3 py-1 text-[12px] font-medium capitalize transition-colors",
                          bodyMode === mode
                            ? "bg-paper-bright text-ink-black"
                            : "text-ash-text hover:text-cream-surface",
                        ].join(" ")}
                      >
                        {mode}
                      </button>
                    ))}
                  </div>
                </div>

                {decoded.kind === "invalid-json" && bodyMode === "formatted" && (
                  <div className="rounded-[8px] border border-ember-orange/60 bg-ember-orange/15 px-3.5 py-2 text-[13px] text-[#ffccb8]">
                    Content-Type indicates JSON, but the body could not be parsed. Displaying raw
                    text instead.
                  </div>
                )}

                {bodyMode === "base64" ? (
                  <CodeViewer
                    label="body.base64"
                    content={record.body_base64}
                    meta={`${record.body_base64.length} chars`}
                    maxHeightClass="max-h-[480px]"
                  />
                ) : decoded.kind === "binary" ? (
                  <div className="space-y-2.5">
                    <p className="text-[13px] text-ash-text">
                      Binary payload detected. Showing hex dump preview (switch to Base64 for the
                      encoded representation).
                    </p>
                    <CodeViewer
                      label="body.bin (hex)"
                      content={decoded.hexPreview}
                      meta={formatBytes(record.body_size)}
                      maxHeightClass="max-h-[440px]"
                    />
                  </div>
                ) : decoded.kind === "form" && bodyMode === "formatted" ? (
                  <KeyValueTable
                    entries={decoded.formPairs}
                    keyLabel="Field"
                    valueLabel="Value"
                    emptyMessage="Form body is empty."
                    copyJsonLabel="Copy JSON"
                    variant="dark"
                    title="form.urlencoded"
                    showTrafficLights
                  />
                ) : (
                  <CodeViewer
                    label={
                      decoded.kind === "json" && bodyMode === "formatted"
                        ? "body.json"
                        : "body.raw"
                    }
                    content={
                      bodyMode === "raw"
                        ? decoded.rawText
                        : decoded.kind === "json"
                          ? decoded.formattedText
                          : decoded.rawText
                    }
                    language={
                      decoded.kind === "json" && bodyMode === "formatted" ? "json" : "text"
                    }
                    meta={formatBytes(record.body_size)}
                    showLineNumbers
                    maxHeightClass="max-h-[520px]"
                  />
                )}
              </>
            )}
          </div>
        )}

        {activeTab === "headers" && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[12px] text-ash-text">
                {headerEntries.length} captured HTTP{" "}
                {headerEntries.length === 1 ? "header" : "headers"}
              </span>

              <div className="inline-flex rounded-full border border-graphite-border bg-ink-black p-0.5">
                {(
                  [
                    { id: "inspector", label: "Inspector" },
                    { id: "raw", label: "Raw HTTP" },
                  ] as const
                ).map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => setHeadersMode(mode.id)}
                    className={[
                      "cursor-pointer rounded-full px-3 py-1 text-[12px] font-medium transition-colors",
                      headersMode === mode.id
                        ? "bg-paper-bright text-ink-black"
                        : "text-ash-text hover:text-cream-surface",
                    ].join(" ")}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>
            </div>

            {headersMode === "raw" ? (
              <CodeViewer
                label="headers.http"
                content={rawHeadersText || "(none)"}
                language="http"
                meta={`${headerEntries.length} lines`}
                showLineNumbers
                maxHeightClass="max-h-[500px]"
              />
            ) : (
              <KeyValueTable
                entries={headerEntries}
                keyLabel="Header"
                valueLabel="Value"
                emptyMessage="No headers captured."
                searchable
                copyJsonLabel="Copy JSON"
                variant="dark"
                title="request.headers"
                showTrafficLights
              />
            )}
          </div>
        )}

        {activeTab === "query" && (
          <div className="space-y-4">
            <CodeViewer
              label="query.string"
              content={record.query || "(none)"}
              language="text"
              meta={`${queryEntries.length} params`}
              showTrafficLights={false}
              maxHeightClass="max-h-[120px]"
            />

            <KeyValueTable
              entries={queryEntries}
              keyLabel="Parameter"
              valueLabel="Value"
              emptyMessage="No query parameters were included."
              searchable
              copyJsonLabel="Copy JSON"
              variant="dark"
              title="query_params"
              showTrafficLights
            />
          </div>
        )}

        {activeTab === "replay" && <ReplayPanel record={record} />}
      </div>
    </section>
  );
}

interface LedgerCellProps {
  label: string;
  value: string;
  fullWidth?: boolean;
  copyable?: boolean;
  borderBottom?: boolean;
  borderLeft?: boolean;
}

function LedgerCell({
  label,
  value,
  fullWidth = false,
  copyable = false,
  borderBottom = false,
  borderLeft = false,
}: LedgerCellProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const ok = await copyToClipboard(value);
    if (!ok) return;
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1400);
  };

  return (
    <div
      className={[
        "px-3.5 py-2.5",
        fullWidth ? "sm:col-span-2" : "",
        borderBottom ? "border-b border-graphite-border/80" : "",
        borderLeft ? "sm:border-l sm:border-graphite-border/80" : "",
      ].join(" ")}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-[10px] font-medium uppercase tracking-[0.06em] text-ash-text">
          {label}
        </span>
        {copyable && (
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded-full text-ash-text transition-colors hover:bg-charcoal-surface hover:text-paper-bright"
            title={`Copy ${label}`}
            aria-label={`Copy ${label}`}
          >
            {copied ? (
              <Check className="h-3 w-3 text-mint-green" strokeWidth={2} />
            ) : (
              <Copy className="h-3 w-3" strokeWidth={1.5} />
            )}
          </button>
        )}
      </div>
      <div className="mt-1 font-mono text-[12px] text-[#e6e1d4] break-all select-text">
        {value}
      </div>
    </div>
  );
}
