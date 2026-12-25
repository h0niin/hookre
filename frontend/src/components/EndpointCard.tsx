import { Check, ChevronDown, ChevronRight, Copy, Terminal } from "lucide-react";
import { useState } from "react";
import { getHookEndpointUrl } from "../lib/api";
import { buildSendExampleCurl, copyToClipboard } from "../lib/format";
import { CodeViewer } from "./CodeViewer";

interface EndpointCardProps {
  hookId: string;
}

export function EndpointCard({ hookId }: EndpointCardProps) {
  const endpointUrl = getHookEndpointUrl(hookId);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedId, setCopiedId] = useState(false);
  const [showExamples, setShowExamples] = useState(false);
  const [exampleKind, setExampleKind] = useState<"json" | "get">("json");

  const handleCopyUrl = async () => {
    const ok = await copyToClipboard(endpointUrl);
    if (!ok) return;
    setCopiedUrl(true);
    window.setTimeout(() => setCopiedUrl(false), 1800);
  };

  const handleCopyId = async () => {
    const ok = await copyToClipboard(hookId);
    if (!ok) return;
    setCopiedId(true);
    window.setTimeout(() => setCopiedId(false), 1500);
  };

  return (
    <section
      className="surface-olive overflow-hidden rounded-[12px] border border-olive-border text-cream-surface"
      aria-label="Hook endpoint"
    >
      <div className="space-y-2.5 p-3.5 sm:px-4 sm:py-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <span className="rounded-[4px] border border-copper/55 bg-obsidian px-2 py-0.5 font-mono text-[10px] font-medium uppercase leading-none tracking-[0.06em] text-copper-soft">
              Endpoint
            </span>
            <button
              type="button"
              onClick={() => void handleCopyId()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-[4px] border border-transparent px-1.5 py-0.5 font-mono text-[12px] text-cream-surface/90 transition-colors hover:border-olive-border hover:bg-olive-deep hover:text-paper-bright"
              title="Copy hook ID"
            >
              <span className="truncate">{hookId}</span>
              {copiedId ? (
                <Check className="h-3 w-3 shrink-0 text-mint-green" strokeWidth={2} />
              ) : (
                <Copy className="h-3 w-3 shrink-0 text-cream-surface/60" strokeWidth={1.5} />
              )}
            </button>
            <span className="hidden text-[12px] text-cream-surface/85 xl:inline">
              GET / POST / PUT / PATCH / DELETE / HEAD / OPTIONS
            </span>
          </div>

          <button
            type="button"
            onClick={() => setShowExamples((prev) => !prev)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-olive-border bg-olive-deep px-3 py-1.5 text-[12px] font-medium leading-none text-cream-surface transition-colors hover:border-copper/70 hover:text-paper-bright"
            aria-expanded={showExamples}
          >
            <Terminal className="h-3.5 w-3.5 text-copper-soft" strokeWidth={1.5} />
            Quick send
            {showExamples ? (
              <ChevronDown className="h-3.5 w-3.5 text-cream-surface/70" strokeWidth={1.5} />
            ) : (
              <ChevronRight className="h-3.5 w-3.5 text-cream-surface/70" strokeWidth={1.5} />
            )}
          </button>
        </div>

        {/* Prominent obsidian command bar + terracotta pill copy CTA */}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="flex min-w-0 flex-1 items-center gap-2.5 rounded-[8px] border border-olive-border bg-obsidian px-3.5 py-2.5">
            <span className="shrink-0 font-mono text-[13px] text-copper select-none">&gt;</span>
            <code className="min-w-0 flex-1 truncate font-mono text-[13px] text-paper-bright select-all">
              {endpointUrl}
            </code>
          </div>

          <button
            type="button"
            onClick={() => void handleCopyUrl()}
            className={[
              "inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full px-5 py-2.5 text-[13px] font-semibold leading-none transition-colors",
              copiedUrl
                ? "bg-moss text-[#c6f6cf]"
                : "bg-ember-solid text-paper-bright hover:bg-ember-solid-hover",
            ].join(" ")}
          >
            {copiedUrl ? (
              <>
                <Check className="h-4 w-4" strokeWidth={2.25} />
                Copied URL
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" strokeWidth={2} />
                Copy endpoint
              </>
            )}
          </button>
        </div>

        {showExamples && (
          <div className="space-y-2.5 border-t border-olive-border pt-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[12px] text-cream-surface/85">
                Ready-to-run terminal commands for this endpoint
              </span>
              <div className="inline-flex rounded-full border border-olive-border bg-olive-deep p-0.5">
                <button
                  type="button"
                  onClick={() => setExampleKind("json")}
                  className={[
                    "cursor-pointer rounded-full px-3 py-1 text-[11px] font-medium transition-colors",
                    exampleKind === "json"
                      ? "bg-paper-bright text-ink-black"
                      : "text-cream-surface/70 hover:text-paper-bright",
                  ].join(" ")}
                >
                  POST JSON
                </button>
                <button
                  type="button"
                  onClick={() => setExampleKind("get")}
                  className={[
                    "cursor-pointer rounded-full px-3 py-1 text-[11px] font-medium transition-colors",
                    exampleKind === "get"
                      ? "bg-paper-bright text-ink-black"
                      : "text-cream-surface/70 hover:text-paper-bright",
                  ].join(" ")}
                >
                  GET Query
                </button>
              </div>
            </div>

            <CodeViewer
              label={exampleKind === "json" ? "curl — POST JSON" : "curl — GET query"}
              content={buildSendExampleCurl(endpointUrl, exampleKind)}
              language="shell"
              maxHeightClass="max-h-[180px]"
            />
          </div>
        )}
      </div>
    </section>
  );
}
