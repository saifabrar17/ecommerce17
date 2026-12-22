import type { FulfillmentMode } from "@prisma/client";
import { getFulfillmentLabel } from "@/lib/store-utils";

interface StatusBadgeProps {
  mode: FulfillmentMode;
  etaText?: string | null;
  size?: "sm" | "md";
}

export function StatusBadge({ mode, etaText, size = "sm" }: StatusBadgeProps) {
  const padding = size === "md" ? "px-2.5 py-1 text-xs" : "px-2 py-0.5 text-[11px]";

  if (mode === "IN_STOCK") {
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 font-medium text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/60 dark:text-emerald-300 ${padding}`}
      >
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" aria-hidden="true" />
        {getFulfillmentLabel(mode)}
      </span>
    );
  }

  if (mode === "PRE_BOOK") {
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 font-medium text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/60 dark:text-amber-300 ${padding}`}
      >
        <span className="h-1.5 w-1.5 rounded-full bg-amber-500" aria-hidden="true" />
        <span>
          {getFulfillmentLabel(mode)}
          {size === "md" && etaText ? ` · ${etaText}` : ""}
        </span>
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-zinc-100 font-medium text-zinc-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 ${padding}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-zinc-400" aria-hidden="true" />
      {getFulfillmentLabel(mode)}
    </span>
  );
}

export function SavingsBadge({ percent }: { percent: number }) {
  return (
    <span className="inline-flex items-center rounded-full bg-zinc-900 px-2 py-0.5 text-[11px] font-semibold tracking-tight text-white dark:bg-zinc-100 dark:text-zinc-900">
      Save {percent}%
    </span>
  );
}
