import { Check, Copy, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { copyToClipboard } from "../lib/format";

interface KeyValueTableProps {
  entries: [string, string][];
  keyLabel?: string;
  valueLabel?: string;
  emptyMessage?: string;
  searchable?: boolean;
  copyJsonLabel?: string;
  variant?: "light" | "dark";
  title?: string;
  showTrafficLights?: boolean;
}

export function KeyValueTable({
  entries,
  keyLabel = "Name",
  valueLabel = "Value",
  emptyMessage = "No entries captured.",
  searchable = false,
  copyJsonLabel,
  variant = "dark",
  title,
  showTrafficLights = false,
}: KeyValueTableProps) {
  const [filter, setFilter] = useState("");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [copiedAll, setCopiedAll] = useState(false);

  const isDark = variant === "dark";

  const filtered = useMemo(() => {
    const query = filter.trim().toLowerCase();
    if (!query) return entries;
    return entries.filter(
      ([k, v]) => k.toLowerCase().includes(query) || v.toLowerCase().includes(query),
    );
  }, [entries, filter]);

  const handleCopyRow = async (key: string, value: string, rowId: string) => {
    const ok = await copyToClipboard(`${key}: ${value}`);
    if (!ok) return;
    setCopiedKey(rowId);
    window.setTimeout(() => setCopiedKey(null), 1400);
  };

  const handleCopyAll = async () => {
    const obj: Record<string, string | string[]> = {};
    for (const [key, value] of entries) {
      if (key in obj) {
        const existing = obj[key];
        obj[key] = Array.isArray(existing) ? [...existing, value] : [existing, value];
      } else {
        obj[key] = value;
      }
    }
    const ok = await copyToClipboard(JSON.stringify(obj, null, 2));
    if (!ok) return;
    setCopiedAll(true);
    window.setTimeout(() => setCopiedAll(false), 1600);
  };

  if (entries.length === 0) {
    return (
      <div
        className={[
          "rounded-[10px] border border-dashed px-4 py-8 text-center text-[13px]",
          isDark
            ? "surface-hatch-dark border-graphite-border text-ash-text"
            : "border-warm-border bg-paper-white text-slate-text",
        ].join(" ")}
      >
        {emptyMessage}
      </div>
    );
  }

  return (
    <div
      className={[
        "overflow-hidden rounded-[10px] border",
        isDark
          ? "border-graphite-border bg-ink-black text-[#e6e1d4]"
          : "border-mist-divider bg-paper-white text-ink-black",
      ].join(" ")}
    >
      {(title || searchable || copyJsonLabel) && (
        <div
          className={[
            "flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2",
            isDark
              ? "border-graphite-border bg-charcoal-surface"
              : "border-mist-divider bg-cream-surface",
          ].join(" ")}
        >
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2.5">
            {showTrafficLights && (
              <div className="flex shrink-0 items-center gap-1.5" aria-hidden="true">
                <span className="h-2 w-2 rounded-full bg-hot-pink" />
                <span className="h-2 w-2 rounded-full bg-canary-yellow" />
                <span className="h-2 w-2 rounded-full bg-mint-green" />
              </div>
            )}
            {title && (
              <span
                className={[
                  "shrink-0 font-mono text-[12px]",
                  isDark ? "text-copper-soft" : "font-medium text-ink-black",
                ].join(" ")}
              >
                {title}
              </span>
            )}
            {searchable && (
              <div className="relative min-w-[160px] max-w-[260px] flex-1">
                <Search
                  className={[
                    "pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2",
                    "text-ash-text",
                  ].join(" ")}
                  strokeWidth={1.5}
                />
                <input
                  id="key-value-search"
                  name="key-value-search"
                  type="search"
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                  placeholder={`Filter ${keyLabel.toLowerCase()}...`}
                  aria-label={`Filter ${keyLabel.toLowerCase()}`}
                  className={[
                    "w-full rounded-[4px] border py-1 pl-8 pr-2 text-[12px] focus:outline-none",
                    isDark
                      ? "border-graphite-border bg-obsidian text-cream-surface placeholder:text-ash-text focus:border-copper"
                      : "border-warm-border bg-paper-bright text-ink-black placeholder:text-ash-text focus:border-ink-black",
                  ].join(" ")}
                />
              </div>
            )}
          </div>

          {copyJsonLabel && (
            <button
              type="button"
              onClick={() => void handleCopyAll()}
              className={[
                "inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium leading-none transition-colors",
                isDark
                  ? "border-graphite-border bg-obsidian text-cream-surface hover:border-copper/70 hover:text-paper-bright"
                  : "border-warm-border bg-paper-bright text-ink-black hover:bg-cream-surface",
              ].join(" ")}
            >
              {copiedAll ? (
                <>
                  <Check
                    className={["h-3 w-3", isDark ? "text-mint-green" : "text-ink-black"].join(" ")}
                    strokeWidth={2}
                  />
                  Copied JSON
                </>
              ) : (
                <>
                  <Copy
                    className={["h-3 w-3", isDark ? "text-ash-text" : "text-slate-text"].join(" ")}
                    strokeWidth={1.5}
                  />
                  {copyJsonLabel}
                </>
              )}
            </button>
          )}
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-[13px]">
          <thead>
            <tr
              className={[
                "border-b text-[10px] font-medium uppercase tracking-[0.06em]",
                isDark
                  ? "border-graphite-border bg-obsidian text-ash-text"
                  : "border-mist-divider bg-cream-surface/75 text-slate-text",
              ].join(" ")}
            >
              <th className="w-[34%] px-3.5 py-2 font-medium">{keyLabel}</th>
              <th className="px-3.5 py-2 font-medium">{valueLabel}</th>
              <th className="w-10 px-2 py-2" aria-label="Actions" />
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td
                  colSpan={3}
                  className={[
                    "px-3.5 py-5 text-center text-[13px]",
                    isDark ? "text-ash-text" : "text-slate-text",
                  ].join(" ")}
                >
                  No matching entries for "{filter}".
                </td>
              </tr>
            ) : (
              filtered.map(([key, value], index) => {
                const rowId = `${key}-${index}`;
                return (
                  <tr
                    key={rowId}
                    className={[
                      "group border-b last:border-b-0",
                      isDark
                        ? [
                            "border-graphite-border/70",
                            index % 2 === 0 ? "bg-ink-black" : "bg-obsidian",
                          ].join(" ")
                        : [
                            "border-mist-divider",
                            index % 2 === 0 ? "bg-paper-white" : "bg-cream-surface/60",
                          ].join(" "),
                    ].join(" ")}
                  >
                    <td
                      className="align-top px-3.5 py-2 font-mono text-[12px] font-medium break-all select-text"
                      style={isDark ? { color: "var(--syntax-type)" } : undefined}
                    >
                      <span className={isDark ? undefined : "text-ink-black"}>{key}</span>
                    </td>
                    <td
                      className={[
                        "align-top px-3.5 py-2 font-mono text-[12px] break-all select-text",
                        isDark ? "text-[#e6e1d4]" : "text-slate-text",
                      ].join(" ")}
                    >
                      {value || (
                        <span
                          className={["italic", "text-ash-text"].join(" ")}
                        >
                          (empty)
                        </span>
                      )}
                    </td>
                    <td className="align-top px-2 py-1.5 text-right">
                      <button
                        type="button"
                        onClick={() => void handleCopyRow(key, value, rowId)}
                        className={[
                          "inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full opacity-0 transition-opacity focus-visible:opacity-100 group-hover:opacity-100",
                          isDark
                            ? "text-ash-text hover:bg-charcoal-surface hover:text-paper-bright"
                            : "text-slate-text hover:bg-cream-surface hover:text-ink-black",
                        ].join(" ")}
                        title={`Copy ${key}`}
                        aria-label={`Copy ${key}`}
                      >
                        {copiedKey === rowId ? (
                          <Check
                            className={[
                              "h-3.5 w-3.5",
                              isDark ? "text-mint-green" : "text-ink-black",
                            ].join(" ")}
                            strokeWidth={2}
                          />
                        ) : (
                          <Copy className="h-3.5 w-3.5" strokeWidth={1.5} />
                        )}
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
