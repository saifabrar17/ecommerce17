"use client";

import { useState } from "react";
import Link from "next/link";
import type { PublicProductCard } from "@/lib/store-types";
import {
  formatBdtPrice,
  getCompareAtPrice,
  getDiscountPercent,
  getEffectivePrice,
} from "@/lib/store-utils";
import { ProductVisual } from "@/components/store/ProductVisual";
import { SavingsBadge, StatusBadge } from "@/components/store/StatusBadge";
import { useCompare } from "@/components/store/CompareProvider";
import { useCart } from "@/components/store/CartProvider";
import { useToast } from "@/components/admin/ToastProvider";
import { useIsHydrated } from "@/lib/use-is-hydrated";

interface ProductCardProps {
  product: PublicProductCard;
  priority?: boolean;
}

export function ProductCard({ product, priority = false }: ProductCardProps) {
  const { isInCompare, toggleItem } = useCompare();
  const { addItem } = useCart();
  const { showToast } = useToast();
  const isHydrated = useIsHydrated();
  const inCompare = isHydrated && isInCompare(product.id);
  const [adding, setAdding] = useState(false);

  async function handleQuickAdd() {
    setAdding(true);
    try {
      const res = await fetch(
        `/api/store/cart-item?productId=${encodeURIComponent(product.id)}`
      );
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Unable to add item to cart.", "error");
        return;
      }
      addItem(data.item, 1);
    } catch {
      showToast("Network error adding item to cart.", "error");
    } finally {
      setAdding(false);
    }
  }

  const effectivePrice = getEffectivePrice(
    product.regularPrice,
    product.salePrice
  );
  const compareAt = getCompareAtPrice(product.regularPrice, effectivePrice);
  const discountPct = getDiscountPercent(product.regularPrice, effectivePrice);

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-zinc-200/90 bg-white transition hover:border-zinc-300 hover:shadow-sm dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700">
      <div className="relative">
        <Link
          href={`/products/${product.slug}`}
          className="block aspect-square w-full overflow-hidden border-b border-zinc-100 dark:border-zinc-800"
        >
          <ProductVisual
            src={product.primaryImageUrl}
            alt={product.name}
            categorySlug={product.category.slug}
            brandName={product.brand.name}
            priority={priority}
            className="h-full w-full"
            imgClassName="h-full w-full object-contain p-4 transition-transform duration-300 group-hover:scale-[1.03]"
          />
        </Link>

        <div className="pointer-events-none absolute left-2.5 top-2.5 flex flex-col items-start gap-1.5">
          <StatusBadge mode={product.fulfillmentMode} />
        </div>

        {discountPct !== null && (
          <div className="pointer-events-none absolute right-2.5 top-2.5">
            <SavingsBadge percent={discountPct} />
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col p-3.5 sm:p-4">
        <div className="flex items-center justify-between gap-2">
          <Link
            href={`/products?brand=${encodeURIComponent(product.brand.slug)}`}
            className="truncate text-[11px] font-semibold uppercase tracking-wider text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
          >
            {product.brand.name}
          </Link>
          <span className="shrink-0 font-mono text-[10px] text-zinc-400 dark:text-zinc-500">
            {product.productCode}
          </span>
        </div>

        <Link
          href={`/products/${product.slug}`}
          className="mt-1.5 line-clamp-2 text-sm font-semibold leading-snug text-zinc-900 transition-colors group-hover:text-zinc-700 dark:text-zinc-100 dark:group-hover:text-zinc-300"
        >
          {product.name}
        </Link>

        {product.fulfillmentMode === "PRE_BOOK" && product.preBookEtaText && (
          <p className="mt-1 text-[11px] font-medium text-amber-700 dark:text-amber-400">
            ETA: {product.preBookEtaText}
          </p>
        )}

        <div className="mt-auto pt-3">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span className="font-mono text-base font-bold text-zinc-900 tabular-nums dark:text-zinc-100">
              {formatBdtPrice(effectivePrice)}
            </span>
            {compareAt !== null && (
              <span className="font-mono text-xs text-zinc-400 line-through tabular-nums dark:text-zinc-500">
                {formatBdtPrice(compareAt)}
              </span>
            )}
          </div>

          <div className="mt-3 flex items-center gap-2 border-t border-zinc-100 pt-3 dark:border-zinc-800">
            {product.fulfillmentMode === "OUT_OF_STOCK" ? (
              <Link
                href={`/products/${product.slug}`}
                className="flex-1 rounded-lg border border-zinc-900 bg-white px-3 py-1.5 text-center text-xs font-semibold text-zinc-900 transition hover:bg-zinc-100 dark:border-zinc-300 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800"
              >
                Notify Me
              </Link>
            ) : (
              <button
                type="button"
                disabled={adding}
                onClick={handleQuickAdd}
                className={`flex-1 rounded-lg px-3 py-1.5 text-center text-xs font-semibold text-white transition disabled:opacity-60 ${
                  product.fulfillmentMode === "PRE_BOOK"
                    ? "bg-amber-600 hover:bg-amber-700"
                    : "bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
                }`}
              >
                {adding
                  ? "Adding..."
                  : product.fulfillmentMode === "PRE_BOOK"
                    ? "Pre-Book"
                    : "Add to Cart"}
              </button>
            )}

            <button
              type="button"
              onClick={() =>
                toggleItem({
                  id: product.id,
                  slug: product.slug,
                  name: product.name,
                  brandName: product.brand.name,
                  categoryId: product.category.id,
                  categoryName: product.category.name,
                  categorySlug: product.category.slug,
                  regularPrice: product.regularPrice,
                  salePrice: product.salePrice,
                  fulfillmentMode: product.fulfillmentMode,
                  imageUrl: product.primaryImageUrl,
                })
              }
              aria-pressed={inCompare}
              className={`inline-flex shrink-0 items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                inCompare
                  ? "border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900"
                  : "border-zinc-300 bg-white text-zinc-700 hover:border-zinc-400 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-zinc-600 dark:hover:bg-zinc-800"
              }`}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="h-3.5 w-3.5" aria-hidden="true">
                {inCompare ? (
                  <path d="m5 12 5 5L20 7" strokeLinecap="round" strokeLinejoin="round" />
                ) : (
                  <path d="M12 5v14M5 12h14" strokeLinecap="round" />
                )}
              </svg>
              <span className="hidden sm:inline">{inCompare ? "Added" : "Compare"}</span>
              <span className="sr-only sm:hidden">
                {inCompare ? "Remove from compare" : "Add to compare"}
              </span>
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
