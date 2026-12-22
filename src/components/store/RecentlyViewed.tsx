"use client";

import { useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import Link from "next/link";
import type { RecentlyViewedItem } from "@/lib/store-types";
import { formatBdtPrice, getEffectivePrice } from "@/lib/store-utils";
import { ProductVisual } from "@/components/store/ProductVisual";
import { StatusBadge } from "@/components/store/StatusBadge";
import { useIsHydrated } from "@/lib/use-is-hydrated";

const STORAGE_KEY = "buynify:recently-viewed:v1";
const RECENT_EVENT = "buynify:recent-change";
const MAX_RECENT = 8;
const EMPTY_RAW = "[]";

function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(RECENT_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(RECENT_EVENT, callback);
  };
}

function getSnapshot(): string {
  try {
    return window.localStorage.getItem(STORAGE_KEY) ?? EMPTY_RAW;
  } catch {
    return EMPTY_RAW;
  }
}

function getServerSnapshot(): string {
  return EMPTY_RAW;
}

function parseRecent(raw: string): RecentlyViewedItem[] {
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (x): x is RecentlyViewedItem =>
        Boolean(x) && typeof x.id === "string" && typeof x.slug === "string"
    );
  } catch {
    return [];
  }
}

interface RecentlyViewedProps {
  currentProduct: RecentlyViewedItem;
}

export function RecentlyViewed({ currentProduct }: RecentlyViewedProps) {
  const raw = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const hydrated = useIsHydrated();
  const recordedIdRef = useRef<string | null>(null);

  const recentItems = useMemo(() => {
    if (!hydrated) return [];
    return parseRecent(raw)
      .filter((item) => item.id !== currentProduct.id)
      .slice(0, 6);
  }, [hydrated, raw, currentProduct.id]);

  // Persist current product into localStorage only after capturing initial list
  useEffect(() => {
    if (recordedIdRef.current === currentProduct.id) return;
    recordedIdRef.current = currentProduct.id;

    try {
      const existing = parseRecent(
        window.localStorage.getItem(STORAGE_KEY) ?? EMPTY_RAW
      );
      const next = [
        currentProduct,
        ...existing.filter((item) => item.id !== currentProduct.id),
      ].slice(0, MAX_RECENT);
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      window.dispatchEvent(new Event(RECENT_EVENT));
    } catch {
      // Ignore storage errors
    }
  }, [currentProduct]);

  if (recentItems.length === 0) {
    return null;
  }

  return (
    <section aria-labelledby="recently-viewed-heading" className="space-y-4">
      <div className="flex items-end justify-between gap-2">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Continue Exploring
          </p>
          <h2
            id="recently-viewed-heading"
            className="mt-0.5 text-xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100"
          >
            Recently Viewed
          </h2>
        </div>
      </div>

      <div className="flex gap-3.5 overflow-x-auto pb-2">
        {recentItems.map((item) => {
          const effective = getEffectivePrice(item.regularPrice, item.salePrice);
          return (
            <Link
              key={item.id}
              href={`/products/${item.slug}`}
              className="group flex w-44 shrink-0 flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white transition hover:border-zinc-400 hover:shadow-xs sm:w-48 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-600"
            >
              <ProductVisual
                src={item.imageUrl}
                alt={item.name}
                categorySlug={item.categorySlug}
                brandName={item.brandName}
                compact
                className="aspect-square w-full border-b border-zinc-100 dark:border-zinc-800"
                imgClassName="h-full w-full object-contain p-3 transition-transform duration-300 group-hover:scale-105"
              />
              <div className="flex flex-1 flex-col p-3">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  {item.brandName}
                </p>
                <p className="mt-0.5 line-clamp-2 text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                  {item.name}
                </p>
                <div className="mt-auto flex items-center justify-between gap-2 pt-2">
                  <span className="font-mono text-xs font-bold text-zinc-900 tabular-nums dark:text-zinc-100">
                    {formatBdtPrice(effective)}
                  </span>
                  <StatusBadge mode={item.fulfillmentMode} />
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
