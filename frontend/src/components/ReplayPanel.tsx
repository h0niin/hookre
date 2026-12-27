import { AlertTriangle, CheckCircle2, RotateCcw } from "lucide-react";
import { type FormEvent, useEffect, useMemo, useState } from "react";
import { ApiError, replayCapturedRequest } from "../lib/api";
import { decodeBody, encodeTextToBase64, filterReplayHeaders } from "../lib/body";
import { formatBytes } from "../lib/format";
import type { CapturedRequest, ReplayPayload, ReplayResult } from "../types/webhook";
import { CodeViewer } from "./CodeViewer";
import { KeyValueTable } from "./KeyValueTable";
import { MethodBadge, StatusBadge } from "./MethodBadge";
import FoldSend from "./ui/FoldSend";

interface ReplayPanelProps {
  record: CapturedRequest;
}

interface ReplayErrorState {
  kind: "validation" | "bad_request" | "not_found" | "upstream" | "unknown";
  message: string;
  status?: number;
}

interface ReplaySuccessState {
  result: ReplayResult;
  elapsedMs: number;
  targetUrl: string;
}

export function ReplayPanel({ record }: ReplayPanelProps) {
  const [targetUrl, setTargetUrl] = useState("");
  const [overrideHeaders, setOverrideHeaders] = useState(false);
  const [headersJson, setHeadersJson] = useState("");
  const [overrideBody, setOverrideBody] = useState(false);
  const [bodyText, setBodyText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [responseView, setResponseView] = useState<"body" | "headers">("body");
  const [replaySuccess, setReplaySuccess] = useState<ReplaySuccessState | null>(null);
  const [replayError, setReplayError] = useState<ReplayErrorState | null>(null);

  useEffect(() => {
    setReplaySuccess(null);
    setReplayError(null);
    setResponseView("body");
    setOverrideHeaders(false);
    setHeadersJson("");
    setOverrideBody(false);
    setBodyText("");
  }, [record.id]);

  const capturedDecoded = useMemo(
    () => decodeBody(record.body_base64, record.content_type),
    [record.body_base64, record.content_type],
  );

  const responseDecoded = useMemo(() => {
    if (!replaySuccess) return null;
    const contentType =
      Object.entries(replaySuccess.result.headers).find(
        ([k]) => k.toLowerCase() === "content-type",
      )?.[1] ?? null;
    return decodeBody(replaySuccess.result.body_base64, contentType);
  }, [replaySuccess]);

  const handlePrefillHeaders = () => {
    const filtered = filterReplayHeaders(record.headers);
    setOverrideHeaders(true);
    setHeadersJson(JSON.stringify(filtered, null, 2));
    setReplayError(null);
  };

  const handlePrefillBody = () => {
    setOverrideBody(true);
    setBodyText(
      capturedDecoded.kind === "json"
        ? capturedDecoded.formattedText
        : capturedDecoded.kind === "binary"
          ? ""
          : capturedDecoded.rawText,
    );
    setReplayError(null);
  };

  const executeReplay = async () => {
    setReplayError(null);
    setReplaySuccess(null);

    const trimmedUrl = targetUrl.trim();
    if (!trimmedUrl) {
      const msg = "Enter a target URL to replay this request.";
      setReplayError({ kind: "validation", message: msg });
      throw new Error(msg);
    }

    try {
      const parsedUrl = new URL(trimmedUrl);
      if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
        setReplayError({
          kind: "validation",
          message: "Target URL must use http:// or https://.",
        });
        return;
      }
    } catch {
      setReplayError({
        kind: "validation",
        message: "Target URL is not a valid absolute URL (e.g. http://localhost:9000/webhook).",
      });
      return;
    }

    const payload: ReplayPayload = { target_url: trimmedUrl };

    if (overrideHeaders && headersJson.trim()) {
      let parsed: unknown;
      try {
        parsed = JSON.parse(headersJson);
      } catch (err) {
        setReplayError({
          kind: "validation",
          message: `Invalid custom headers JSON: ${err instanceof Error ? err.message : "Parse error"}`,
        });
        return;
      }
      if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
        setReplayError({
          kind: "validation",
          message: "Custom headers must be a JSON object of string key/value pairs.",
        });
        return;
      }
      const validated: Record<string, string> = {};
      for (const [key, value] of Object.entries(parsed)) {
        if (typeof value !== "string") {
          setReplayError({
            kind: "validation",
            message: `Header "${key}" must have a string value.`,
          });
          return;
        }
        validated[key] = value;
      }
      payload.headers = validated;
    }

    if (overrideBody) {
      payload.body_base64 = encodeTextToBase64(bodyText);
    }

    setSubmitting(true);
    const startedAt = performance.now();

    try {
      const result = await replayCapturedRequest(record.id, payload);
      setReplaySuccess({
        result,
        elapsedMs: Math.round(performance.now() - startedAt),
        targetUrl: trimmedUrl,
      });
      setResponseView("body");
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 400) {
          setReplayError({ kind: "bad_request", status: err.status, message: err.detail });
        } else if (err.status === 404) {
          setReplayError({
            kind: "not_found",
            status: err.status,
            message: "Captured request was not found or has expired.",
          });
        } else if (err.status === 502) {
          setReplayError({ kind: "upstream", status: err.status, message: err.detail });
        } else {
          setReplayError({ kind: "unknown", status: err.status, message: err.detail });
        }
      } else {
        setReplayError({
          kind: "unknown",
          message: err instanceof Error ? err.message : "Unexpected error while replaying request.",
        });
      }
      throw err;
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void executeReplay().catch(() => {});
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2.5 rounded-[10px] border border-graphite-border bg-charcoal-surface px-3.5 py-2.5 text-[12px] leading-[1.45] text-ash-text">
        <MethodBadge method={record.method} compact tone="dark" />
        <span>
          Dispatched from the FastAPI backend via HTTPX (
          <span className="font-mono text-cream-surface">10s</span> timeout, redirects disabled,{" "}
          <span className="font-mono text-cream-surface">1 MiB</span> response limit, hop-by-hop
          headers stripped).
        </span>
      </div>

      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
        <div className="space-y-1.5">
          <label
            htmlFor="replay-target-url"
            className="block font-mono text-caption font-medium uppercase tracking-[0.06em] text-copper-soft"
          >
            Target URL
          </label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="flex min-w-0 flex-1 items-center gap-2 rounded-lg border border-graphite-border bg-ink-black px-3 py-2 transition-colors focus-within:border-copper">
              <span className="shrink-0 font-mono text-[12px] text-copper select-none">&gt;</span>
              <input
                id="replay-target-url"
                name="replay-target-url"
                type="text"
                value={targetUrl}
                onChange={(e) => setTargetUrl(e.target.value)}
                placeholder="https://example.com/webhook"
                className="min-w-0 flex-1 bg-transparent font-mono text-[13px] text-paper-bright placeholder:text-ash-text focus:outline-none"
              />
            </div>
            <FoldSend
              onSend={executeReplay}
              disabled={submitting}
              label="Replay request"
              pendingLabel="Replaying"
              successLabel="Replayed"
              retryLabel="Try again"
              background="#b5451c"
              color="#fdfbf4"
              successColor="#7bd88f"
              errorColor="#f29b91"
              width={168}
              height={42}
              radius={999}
              foldDuration={380}
              flightDuration={480}
              resetDelay={1600}
              className="shrink-0"
            />
          </div>
        </div>

        <div className="overflow-hidden rounded-[10px] border border-graphite-border bg-ink-black">
          <div className="space-y-2.5 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="replay-override-headers"
                className="inline-flex cursor-pointer items-center gap-2 text-[13px] font-medium text-cream-surface"
              >
                <input
                  id="replay-override-headers"
                  name="replay-override-headers"
                  type="checkbox"
                  checked={overrideHeaders}
                  onChange={(e) => setOverrideHeaders(e.target.checked)}
                  className="h-3.5 w-3.5 accent-copper"
                />
                Replace outbound headers (JSON object)
              </label>
              <button
                type="button"
                onClick={handlePrefillHeaders}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-graphite-border bg-charcoal-surface px-2.5 py-1 text-[11px] font-medium text-cream-surface transition-colors hover:border-copper/70"
              >
                <RotateCcw className="h-3 w-3 text-copper-soft" strokeWidth={1.5} />
                Pre-fill filtered headers
              </button>
            </div>

            {overrideHeaders && (
              <textarea
                id="replay-headers-json"
                name="replay-headers-json"
                value={headersJson}
                onChange={(e) => setHeadersJson(e.target.value)}
                rows={4}
                placeholder='{"X-Replay": "1", "Content-Type": "application/json"}'
                aria-label="Custom replay headers JSON"
                className="scroll-dark w-full rounded-[6px] border border-graphite-border bg-obsidian p-3 font-mono text-[13px] leading-[1.45] text-[#e6e1d4] placeholder:text-ash-text focus:border-copper focus:outline-none"
              />
            )}
          </div>

          <div className="space-y-2.5 border-t border-graphite-border p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="replay-override-body"
                className="inline-flex cursor-pointer items-center gap-2 text-[13px] font-medium text-cream-surface"
              >
                <input
                  id="replay-override-body"
                  name="replay-override-body"
                  type="checkbox"
                  checked={overrideBody}
                  onChange={(e) => setOverrideBody(e.target.checked)}
                  className="h-3.5 w-3.5 accent-copper"
                />
                Override request body
              </label>
              {capturedDecoded.kind !== "empty" && capturedDecoded.kind !== "binary" && (
                <button
                  type="button"
                  onClick={handlePrefillBody}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-graphite-border bg-charcoal-surface px-2.5 py-1 text-[11px] font-medium text-cream-surface transition-colors hover:border-copper/70"
                >
                  <RotateCcw className="h-3 w-3 text-copper-soft" strokeWidth={1.5} />
                  Pre-fill captured body
                </button>
              )}
            </div>

            {overrideBody && (
              <textarea
                id="replay-body-text"
                name="replay-body-text"
                value={bodyText}
                onChange={(e) => setBodyText(e.target.value)}
                rows={5}
                placeholder="Replacement request body (UTF-8 encoded as base64)"
                aria-label="Replacement replay body"
                className="scroll-dark w-full rounded-[6px] border border-graphite-border bg-obsidian p-3 font-mono text-[13px] leading-[1.45] text-[#e6e1d4] placeholder:text-ash-text focus:border-copper focus:outline-none"
              />
            )}
          </div>
        </div>
      </form>

      {/* Replay Error States */}
      {replayError && (
        <div
          className="rounded-[10px] border border-ember-orange/65 bg-ember-orange/15 p-4"
          role="alert"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#ff9f7d]" strokeWidth={1.75} />
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-body font-bold text-paper-bright">
                  {replayError.kind === "validation" && "Invalid replay input"}
                  {replayError.kind === "bad_request" && "Backend rejected replay request"}
                  {replayError.kind === "not_found" && "Captured request not found"}
                  {replayError.kind === "upstream" && "Connection or upstream replay error"}
                  {replayError.kind === "unknown" && "Replay failed"}
                </span>
                {replayError.status && (
                  <span className="rounded-full border border-ember-orange/60 bg-ink-black px-2 py-0.5 font-mono text-caption font-medium text-[#ffb094]">
                    API {replayError.status}
                  </span>
                )}
              </div>
              <p className="font-mono text-[12px] text-[#ffd4c4] wrap-break-word">
                {replayError.message}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Replay Response Inspection */}
      {replaySuccess && responseDecoded && (
        <div className="space-y-3 rounded-[10px] border border-copper/50 bg-charcoal-surface p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {replaySuccess.result.status_code >= 200 && replaySuccess.result.status_code < 400 ? (
                <CheckCircle2 className="h-4 w-4 text-mint-green" strokeWidth={1.75} />
              ) : (
                <AlertTriangle className="h-4 w-4 text-[#ff9f7d]" strokeWidth={1.75} />
              )}
              <span className="text-body font-bold text-paper-bright">Replay Response</span>
              <StatusBadge statusCode={replaySuccess.result.status_code} />
              <span className="font-mono text-[12px] text-copper-soft tabular-nums">
                {formatBytes(replaySuccess.result.body_size)}
              </span>
              <span className="font-mono text-[12px] text-ash-text tabular-nums">
                {replaySuccess.elapsedMs} ms
              </span>
            </div>

            <div className="inline-flex rounded-full border border-graphite-border bg-ink-black p-0.5">
              <button
                type="button"
                onClick={() => setResponseView("body")}
                className={[
                  "cursor-pointer rounded-full px-3 py-1 text-[12px] font-medium transition-colors",
                  responseView === "body"
                    ? "bg-paper-bright text-ink-black"
                    : "text-ash-text hover:text-cream-surface",
                ].join(" ")}
              >
                Body
              </button>
              <button
                type="button"
                onClick={() => setResponseView("headers")}
                className={[
                  "cursor-pointer rounded-full px-3 py-1 text-[12px] font-medium transition-colors",
                  responseView === "headers"
                    ? "bg-paper-bright text-ink-black"
                    : "text-ash-text hover:text-cream-surface",
                ].join(" ")}
              >
                Headers ({Object.keys(replaySuccess.result.headers).length})
              </button>
            </div>
          </div>

          <div
            className="truncate font-mono text-[11px] text-ash-text"
            title={replaySuccess.targetUrl}
          >
            Target: <span className="text-cream-surface">{replaySuccess.targetUrl}</span>
          </div>

          {replaySuccess.result.status_code >= 400 && (
            <div className="rounded-[6px] border border-ember-orange/55 bg-ink-black px-3 py-2 text-[12px] text-[#ffb094]">
              Target returned HTTP {replaySuccess.result.status_code}. Inspect the response payload
              and headers below.
            </div>
          )}

          {responseView === "headers" ? (
            <KeyValueTable
              entries={Object.entries(replaySuccess.result.headers)}
              keyLabel="Header"
              valueLabel="Value"
              emptyMessage="Target returned no headers."
              copyJsonLabel="Copy JSON"
              variant="dark"
              title="response.headers"
              showTrafficLights
            />
          ) : responseDecoded.kind === "empty" ? (
            <div className="surface-hatch-dark rounded-[10px] border border-dashed border-graphite-border px-4 py-6 text-center text-[13px] text-ash-text">
              Response body is empty (0 B).
            </div>
          ) : responseDecoded.kind === "binary" ? (
            <CodeViewer
              label="response.bin (hex)"
              content={responseDecoded.hexPreview}
              meta={formatBytes(replaySuccess.result.body_size)}
              maxHeightClass="max-h-[260px]"
            />
          ) : (
            <CodeViewer
              label={responseDecoded.kind === "json" ? "response.json" : "response.txt"}
              content={
                responseDecoded.kind === "json"
                  ? responseDecoded.formattedText
                  : responseDecoded.rawText
              }
              language={responseDecoded.kind === "json" ? "json" : "text"}
              meta={formatBytes(replaySuccess.result.body_size)}
              showLineNumbers
              maxHeightClass="max-h-[340px]"
            />
          )}
        </div>
      )}
    </div>
  );
}
