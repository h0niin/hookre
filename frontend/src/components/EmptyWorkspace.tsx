import { Loader2, Plus } from "lucide-react";
import { type FormEvent, useState } from "react";
import { RoutesTerminal } from "./RoutesTerminal";
import ArrowFillButton from "./ui/arrow-fill-button";
import GradientText from "./ui/GradientText";
import KineticGrid from "./ui/kinetic-grid";
import { ShinyButton } from "./ui/shiny-button";

interface EmptyWorkspaceProps {
  creatingHook: boolean;
  onCreateHook: () => void;
  onLoadHook: (hookId: string) => void;
}

export function EmptyWorkspace({
  creatingHook,
  onCreateHook,
  onLoadHook,
}: EmptyWorkspaceProps) {
  const [hookIdInput, setHookIdInput] = useState("");
  const [error, setError] = useState<string | null>(null);

  const submitHookId = () => {
    const trimmed = hookIdInput.trim();
    if (!trimmed) {
      setError("Paste a hook ID to open it.");
      return;
    }
    setError(null);
    onLoadHook(trimmed);
  };

  const handleLoad = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    submitHookId();
  };

  return (
    <KineticGrid className="flex-1">
      <div className="relative h-full w-full overflow-y-auto">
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

      <div className="mx-auto grid min-h-full w-full max-w-290 grid-cols-1 items-center gap-10 px-6 py-10 sm:px-10 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] lg:gap-14 lg:py-12">
        {/* Left editorial column */}
        <div className="space-y-6">
          <div className="inline-flex items-center gap-2 rounded-[4px] border border-warm-border bg-paper-bright px-2.5 py-1 text-label-sm uppercase leading-none text-olive-deep">
            <span className="h-1.5 w-1.5 rounded-full bg-ember-orange" aria-hidden="true" />
            Webhook Inspector & Replayer
          </div>

          <h1 className="font-neue-haas-display text-[38px] font-black leading-[1.06] tracking-[-0.04em] text-ink-black sm:text-headline-lg">
            <GradientText
              colors={["#141413", "#e05e30", "#c38d6d", "#434434"]}
              animationSpeed={7}
              variant="flow"
              glow={0.18}
              pauseOnHover
            >
              Capture, inspect, and replay live HTTP traffic.
            </GradientText>
          </h1>

          <p className="max-w-110 text-body-lg text-slate-text">
            Spin up a disposable webhook endpoint, stream incoming requests in real time over SSE,
            and inspect headers, query parameters, and payloads inside a dedicated editor.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <ShinyButton
              label={creatingHook ? "Creating..." : "Create hook"}
              onClick={onCreateHook}
              disabled={creatingHook}
              size="md"
              fillColor="#141413"
              labelColor="#fdfbf4"
              accentColor="#e05e30"
              accentSoftColor="#d7ab8f"
              icon={
                creatingHook ? (
                  <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2} />
                ) : (
                  <Plus className="h-4 w-4" strokeWidth={2.25} />
                )
              }
            />

            <form
              onSubmit={handleLoad}
              className="flex min-w-57.5 flex-1 items-center gap-1.5 rounded-full border border-warm-border bg-paper-bright py-1 pl-3.5 pr-1 max-w-72.5 transition-colors focus-within:border-ink-black"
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
              <ArrowFillButton
                href="#"
                btnText="Open"
                size="compact"
                className="shrink-0"
                bgColor="#141413"
                textColor="#f4edd8"
                fillBgColor="#fdfbf4"
                fillTextColor="#141413"
                hoverFillBgColor="#e05e30"
                hoverFillTextColor="#141413"
                arrowColor="#e05e30"
                hoverArrowColor="#141413"
                role="button"
                aria-label="Open existing hook"
                onClick={(event) => {
                  event.preventDefault();
                  submitHookId();
                }}
                onKeyDown={(event) => {
                  if (event.key === " ") {
                    event.preventDefault();
                    submitHookId();
                  }
                }}
              />
            </form>
          </div>
          {error && <p className="text-[12px] font-medium text-ember-solid">{error}</p>}

          {/* Crisp technical ledger strip */}
          <div className="grid grid-cols-3 gap-4 border-warm-border/70 pt-5">
            <div>
              <div className="font-mono text-label-md text-ink-black">24h</div>
              <div className="mt-0.5 text-[11px] uppercase tracking-wider text-slate-text">
                Redis TTL
              </div>
            </div>
            <div>
              <div className="font-mono text-label-md text-ink-black">100 req</div>
              <div className="mt-0.5 text-[11px] uppercase tracking-wider text-slate-text">
                Per hook
              </div>
            </div>
            <div>
              <div className="font-mono text-label-md text-ink-black">1 MiB</div>
              <div className="mt-0.5 text-[11px] uppercase tracking-wider text-slate-text">
                Body limit
              </div>
            </div>
          </div>
        </div>

        {/* Right copper-bezeled obsidian routes terminal */}
        <RoutesTerminal />
      </div>
      </div>
    </KineticGrid>
  );
}
