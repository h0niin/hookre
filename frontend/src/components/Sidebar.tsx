import { ArrowRight, Loader2, Plus, Trash2, Webhook, X } from "lucide-react";
import { type FormEvent, useState } from "react";
import { formatRelativeTime } from "../lib/format";
import type { SavedHook } from "../types/webhook";

interface SidebarProps {
  savedHooks: SavedHook[];
  activeHookId: string | null;
  hookCounts: Record<string, number>;
  creatingHook: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onCreateHook: () => void;
  onSelectHook: (hookId: string) => void;
  onRemoveHook: (hookId: string) => void;
}

export function Sidebar({
  savedHooks,
  activeHookId,
  hookCounts,
  creatingHook,
  mobileOpen,
  onCloseMobile,
  onCreateHook,
  onSelectHook,
  onRemoveHook,
}: SidebarProps) {
  const [manualId, setManualId] = useState("");
  const [manualError, setManualError] = useState<string | null>(null);

  const handleLoadSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = manualId.trim();
    if (!trimmed) {
      setManualError("Enter a hook ID.");
      return;
    }
    setManualError(null);
    setManualId("");
    onSelectHook(trimmed);
    onCloseMobile();
  };

  const sidebarContent = (
    <div className="surface-olive flex h-full flex-col text-cream-surface">
      {/* Brand identity — bold geometric grotesque on deep olive-charcoal */}
      <div className="flex h-[54px] shrink-0 items-center justify-between border-b border-olive-border/80 px-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[8px] border border-copper/70 bg-obsidian text-copper-soft">
            <Webhook className="h-3.5 w-3.5" strokeWidth={2} />
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-[16px] font-bold leading-none tracking-[-0.03em] text-paper-bright">
              HookɘЯ
            </span>
            <span className="rounded-[4px] border border-olive-border bg-olive-deep px-1.5 py-0.5 font-mono text-[9px] font-medium uppercase leading-none tracking-[0.06em] text-copper-soft">
              inspect & replay
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onCloseMobile}
          className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-olive-border bg-olive-deep text-cream-surface lg:hidden"
          aria-label="Close sidebar"
        >
          <X className="h-3.5 w-3.5" strokeWidth={1.75} />
        </button>
      </div>

      {/* Primary actions — ivory pill button + olive command-bar loader */}
      <div className="space-y-3 border-b border-olive-border/80 p-4">
        <button
          type="button"
          onClick={() => {
            onCreateHook();
            onCloseMobile();
          }}
          disabled={creatingHook}
          className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-paper-bright px-4 py-2.5 text-[14px] font-semibold leading-none text-ink-black transition-colors hover:bg-cream-surface disabled:cursor-not-allowed disabled:opacity-65"
        >
          {creatingHook ? (
            <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2} />
          ) : (
            <Plus className="h-4 w-4" strokeWidth={2.25} />
          )}
          {creatingHook ? "Creating hook..." : "Create hook"}
        </button>

        <form onSubmit={handleLoadSubmit} className="space-y-1.5">
          <label
            htmlFor="load-hook-id"
            className="block text-[10px] font-medium uppercase tracking-[0.06em] text-cream-surface/70"
          >
            Open existing hook
          </label>
          <div className="flex items-center gap-1.5 rounded-[8px] border border-olive-border bg-olive-input/65 px-2.5 py-1.5 transition-colors focus-within:border-copper">
            <span className="shrink-0 font-mono text-[12px] text-copper-soft select-none">
              &gt;
            </span>
            <input
              id="load-hook-id"
              name="load-hook-id"
              type="text"
              value={manualId}
              onChange={(e) => {
                setManualId(e.target.value);
                if (manualError) setManualError(null);
              }}
              placeholder="paste hook id"
              className="min-w-0 flex-1 bg-transparent font-mono text-[12px] text-paper-bright placeholder:text-cream-surface/50 focus:outline-none"
            />
            <button
              type="submit"
              className="inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-full bg-obsidian text-cream-surface transition-colors hover:bg-ember-solid hover:text-paper-bright"
              title="Load hook ID"
              aria-label="Load hook ID"
            >
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={2} />
            </button>
          </div>
          {manualError && <p className="text-[11px] text-[#ffb094]">{manualError}</p>}
        </form>
      </div>

      {/* Saved hooks header */}
      <div className="flex items-center justify-between px-4 pt-4 pb-2">
        <h2 className="text-[10px] font-medium uppercase tracking-[0.06em] text-cream-surface/85">
          Saved hooks
        </h2>
        <span className="rounded-[4px] border border-olive-border bg-olive-deep px-1.5 py-0.5 font-mono text-[10px] leading-none text-cream-surface/85 tabular-nums">
          {savedHooks.length}
        </span>
      </div>

      {/* Saved hooks list */}
      <nav className="scroll-olive flex-1 overflow-y-auto px-3 pb-4" aria-label="Saved hooks">
        {savedHooks.length === 0 ? (
          <div className="rounded-[10px] border border-dashed border-olive-border bg-olive-deep/65 p-3.5 text-[12px] leading-[1.45] text-cream-surface/75">
            No saved hooks in this browser yet. Create a hook above or paste an existing ID.
          </div>
        ) : (
          <ul className="space-y-1">
            {savedHooks.map((hook) => {
              const isSelected = hook.id === activeHookId;
              const count = hookCounts[hook.id];
              const savedAgo = formatRelativeTime(hook.addedAt);
              return (
                <li
                  key={hook.id}
                  className={[
                    "group relative flex items-center rounded-[8px] border transition-colors",
                    isSelected
                      ? "border-copper/80 bg-obsidian text-paper-bright"
                      : "border-transparent bg-transparent text-cream-surface/85 hover:border-olive-border hover:bg-olive-elevated/80",
                  ].join(" ")}
                >
                  {isSelected && (
                    <span
                      className="absolute bottom-1.5 left-0 top-1.5 w-[3px] rounded-r bg-copper"
                      aria-hidden="true"
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      onSelectHook(hook.id);
                      onCloseMobile();
                    }}
                    className="min-w-0 flex-1 cursor-pointer px-3 py-2 text-left"
                    aria-current={isSelected ? "page" : undefined}
                    title={hook.id}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={[
                          "truncate font-mono text-[12px]",
                          isSelected ? "font-medium text-paper-bright" : "text-cream-surface/90",
                        ].join(" ")}
                      >
                        {hook.id}
                      </span>
                      {typeof count === "number" && (
                        <span
                          className={[
                            "shrink-0 rounded-full px-1.5 py-0.5 font-mono text-[10px] leading-none tabular-nums",
                            isSelected
                              ? "bg-copper/25 text-copper-soft"
                              : "bg-olive-deep text-cream-surface/75",
                          ].join(" ")}
                        >
                          {count}
                        </span>
                      )}
                    </div>
                    <div
                      className={[
                        "mt-1 text-[11px]",
                        isSelected ? "text-ash-text" : "text-cream-surface/85",
                      ].join(" ")}
                    >
                      Saved {savedAgo || "locally"}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => onRemoveHook(hook.id)}
                    className="absolute right-1.5 top-1/3 inline-flex h-7 w-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-obsidian text-cream-surface/85 opacity-0 transition-opacity hover:text-[#ff9f7d] focus-visible:opacity-100 group-hover:opacity-100 max-lg:opacity-100"
                    title="Remove from sidebar (server data is kept)"
                    aria-label={`Remove ${hook.id} from sidebar`}
                  >
                    <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </nav>

      {/* Bottom retention footer */}
      {/* <div className="border-t border-olive-border/80 bg-olive-deep/70 px-4 py-3 text-[11px] leading-[1.45] text-cream-surface/90">
        <div className="flex items-center justify-center gap-2">
          <span className="font-mono text-[10px] uppercase tracking-[0.06em] text-copper-soft">
            Retention
          </span>
          <span className="font-mono text-[10px] text-cream-surface/85">100 req · 1 MiB · 24H TTL</span>
        </div>
        <p className="mt-1 text-[11px] text-cream-surface/60">
          Removing a hook here only removes the local sidebar reference.
        </p>
      </div> */}
    </div>
  );

  return (
    <>
      <aside className="hidden w-[272px] shrink-0 border-r border-olive-deep lg:block">
        {sidebarContent}
      </aside>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Saved hooks"
        >
          <button
            type="button"
            className="fixed inset-0 cursor-default bg-ink-black/60"
            onClick={onCloseMobile}
            aria-label="Close sidebar overlay"
          />
          <aside className="relative z-10 h-full w-[280px] max-w-[85vw] border-r border-olive-deep">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}
