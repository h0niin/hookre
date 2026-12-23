interface MethodBadgeProps {
  method: string;
  compact?: boolean;
  tone?: "light" | "dark" | "inverted";
}

/**
 * HTTP method badges calibrated to the Convex warm ivory, olive, copper, and obsidian palette.
 */
export function MethodBadge({ method, compact = false, tone = "light" }: MethodBadgeProps) {
  const upper = method.toUpperCase();

  let classes = "border-mist-divider bg-paper-white text-slate-text";

  if (tone === "inverted") {
    // Used when a request row is selected on a dark olive-charcoal surface
    switch (upper) {
      case "POST":
        classes = "border-ember-orange bg-ember-orange text-paper-bright";
        break;
      case "GET":
        classes = "border-copper-soft/50 bg-charcoal-surface text-cream-surface";
        break;
      case "PUT":
        classes = "border-copper bg-copper/25 text-copper-soft";
        break;
      case "PATCH":
        classes = "border-iris-violet/45 bg-plum-button/35 text-[#f3dcf0]";
        break;
      case "DELETE":
        classes = "border-ember-orange/60 bg-ember-orange/25 text-[#ffbfa6]";
        break;
      default:
        classes = "border-olive-border bg-olive-deep text-cream-surface";
        break;
    }
  } else if (tone === "dark") {
    switch (upper) {
      case "POST":
        classes = "border-ember-orange/70 bg-ember-orange/20 text-[#ff9f7d]";
        break;
      case "GET":
        classes = "border-mint-green/40 bg-moss/60 text-[#b7f0c2]";
        break;
      case "PUT":
        classes = "border-copper/60 bg-copper/20 text-copper-soft";
        break;
      case "PATCH":
        classes = "border-iris-violet/50 bg-iris-violet/15 text-[#c8c1f4]";
        break;
      case "DELETE":
        classes = "border-hot-pink/50 bg-hot-pink/15 text-[#ff9eb9]";
        break;
      default:
        classes = "border-graphite-border bg-charcoal-surface text-ash-text";
        break;
    }
  } else {
    switch (upper) {
      case "POST":
        classes = "border-ink-black bg-ink-black text-cream-surface";
        break;
      case "GET":
        classes = "border-olive-border/40 bg-paper-bright text-olive-deep";
        break;
      case "PUT":
        classes = "border-copper bg-copper/18 text-[#7d492d]";
        break;
      case "PATCH":
        classes = "border-plum-button/35 bg-plum-button/10 text-plum-button";
        break;
      case "DELETE":
        classes = "border-ember-orange bg-ember-orange text-paper-bright";
        break;
      case "HEAD":
      case "OPTIONS":
        classes = "border-mist-divider bg-cream-surface text-fog-text";
        break;
    }
  }

  return (
    <span
      className={[
        "inline-flex shrink-0 items-center justify-center rounded-[4px] border font-mono font-medium uppercase leading-none tracking-[0.04em]",
        compact ? "min-w-[46px] px-1.5 py-1 text-[10px]" : "min-w-[56px] px-2 py-1 text-[11px]",
        classes,
      ].join(" ")}
    >
      {upper}
    </span>
  );
}

interface StatusBadgeProps {
  statusCode: number;
}

export function StatusBadge({ statusCode }: StatusBadgeProps) {
  let classes = "border-graphite-border bg-charcoal-surface text-cream-surface";
  if (statusCode >= 200 && statusCode < 300) {
    // Rich moss olive row highlight directly sampled from Convex's data table
    classes = "border-mint-green/45 bg-moss text-[#c6f6cf]";
  } else if (statusCode >= 300 && statusCode < 400) {
    classes = "border-signal-blue/50 bg-signal-blue/15 text-[#9fd8f1]";
  } else if (statusCode >= 400 && statusCode < 500) {
    classes = "border-ember-orange/60 bg-ember-orange/20 text-[#ffb094]";
  } else if (statusCode >= 500) {
    classes = "border-hot-pink/55 bg-hot-pink/20 text-[#ffabc3]";
  }

  return (
    <span
      className={[
        "inline-flex shrink-0 items-center rounded-full border px-2.5 py-1 font-mono text-[11px] font-medium leading-none tabular-nums",
        classes,
      ].join(" ")}
    >
      HTTP {statusCode}
    </span>
  );
}
