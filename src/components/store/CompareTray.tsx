"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCompare } from "@/components/store/CompareProvider";
import { useIsHydrated } from "@/lib/use-is-hydrated";
import { ProductVisual } from "@/components/store/ProductVisual";
import { formatBdtPrice, getEffectivePrice } from "@/lib/store-utils";

export function CompareTray() {
  const pathname = usePathname();
  const { items, removeItem, clearAll } = useCompare();
  const hydrated = useIsHydrated();

  if (!hydrated || items.length === 0 || pathname === "/compare") {
    return null;
  }

  const compareHref = `/compare?ids=${encodeURIComponent(
    items.map((item) => item.id).join(",")
  )}`;

  return (
    <aside
      aria-label="Compare products tray"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-zinc-200 bg-white/95 shadow-[0_-8px_30px_rgba(0,0,0,0.08)] backdrop-blur-md dark:border-zinc-800 dark:bg-zinc-900/95"
    >
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:flex-nowrap sm:px-6">
        <div className="flex min-w-0 flex-1 items-center gap-2.5 overflow-x-auto pb-0.5 sm:pb-0">
          <div className="hidden shrink-0 flex-col pr-2 sm:flex">
            <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
              Compare ({items.length}/4)
            </span>
            <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
              {items[0].categoryName}
            </span>
          </div>

          {items.map((item) => {
            const effective = getEffectivePrice(item.regularPrice, item.salePrice);
            return (
              <div
                key={item.id}
                className="group relative flex shrink-0 items-center gap-2 rounded-xl border border-zinc-200 bg-zinc-50 py-1.5 pl-1.5 pr-7 dark:border-zinc-800 dark:bg-zinc-800/60"
              >
                <ProductVisual
                  src={item.imageUrl}
                  alt={item.name}
                  categorySlug={item.categorySlug}
                  compact
                  className="h-9 w-9 shrink-0 rounded-lg border border-zinc-200 dark:border-zinc-800"
                  imgClassName="h-full w-full object-contain p-0.5"
                />
                <div className="max-w-[8.5rem] sm:max-w-[10rem]">
                  <p className="truncate text-xs font-medium text-zinc-900 dark:text-zinc-100">
                    {item.name}
                  </p>
                  <p className="font-mono text-[11px] text-zinc-500 tabular-nums dark:text-zinc-400">
                    {formatBdtPrice(effective)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => removeItem(item.id)}
                  aria-label={`Remove ${item.name} from compare`}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-zinc-400 hover:bg-zinc-200 hover:text-zinc-900 dark:text-zinc-500 dark:hover:bg-zinc-700 dark:hover:text-zinc-100"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-3.5 w-3.5" aria-hidden="true">
                    <path d="M18 6 6 18M6 6l12 12" strokeLinecap="round" />
                  </svg>
                </button>
              </div>
            );
          })}

          {items.length < 4 && (
            <Link
              href={`/products?category=${encodeURIComponent(items[0].categorySlug)}`}
              className="hidden shrink-0 items-center justify-center rounded-xl border border-dashed border-zinc-300 px-3 py-2.5 text-xs font-medium text-zinc-500 transition hover:border-zinc-500 hover:text-zinc-900 lg:inline-flex dark:border-zinc-700 dark:text-zinc-400 dark:hover:border-zinc-500 dark:hover:text-zinc-100"
            >
              + Add more
            </Link>
          )}
        </div>

        <div className="flex w-full shrink-0 items-center justify-end gap-2 sm:w-auto">
          <button
            type="button"
            onClick={clearAll}
            className="rounded-lg px-3 py-2 text-xs font-medium text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
          >
            Clear
          </button>
          <Link
            href={compareHref}
            className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-zinc-800 sm:text-sm dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
          >
            <span>Compare Now</span>
            <span className="rounded bg-white/20 px-1.5 py-0.5 font-mono text-[10px] leading-none dark:bg-zinc-900/15">
              {items.length}
            </span>
          </Link>
        </div>
      </div>
    </aside>
  );
}
