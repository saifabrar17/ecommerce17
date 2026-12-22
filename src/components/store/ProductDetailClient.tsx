"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import Link from "next/link";
import type { PublicProductDetail, PublicVariant } from "@/lib/store-types";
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
import { useIsHydrated } from "@/lib/use-is-hydrated";
import { NotifyMeDialog } from "@/components/store/NotifyMeDialog";

interface ProductDetailClientProps {
  product: PublicProductDetail;
}

export function ProductDetailClient({ product }: ProductDetailClientProps) {
  const { isInCompare, toggleItem } = useCompare();
  const { addItem: addToCart } = useCart();
  const isHydrated = useIsHydrated();
  const inCompare = isHydrated && isInCompare(product.id);

  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(
    product.variants[0]?.id ?? null
  );
  const [activeMediaIndex, setActiveMediaIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [notifyOpen, setNotifyOpen] = useState(false);

  const lightboxRef = useRef<HTMLDialogElement>(null);
  const lightboxTitleId = useId();

  const selectedVariant: PublicVariant | null = useMemo(() => {
    if (product.variants.length === 0) return null;
    return (
      product.variants.find((v) => v.id === selectedVariantId) ??
      product.variants[0]
    );
  }, [product.variants, selectedVariantId]);

  const effectivePrice = getEffectivePrice(
    product.regularPrice,
    product.salePrice,
    selectedVariant?.priceOverride
  );
  const compareAt = getCompareAtPrice(
    selectedVariant?.priceOverride && selectedVariant.priceOverride > product.regularPrice
      ? selectedVariant.priceOverride
      : product.regularPrice,
    effectivePrice
  );
  const discountPct =
    compareAt !== null ? getDiscountPercent(compareAt, effectivePrice) : null;

  const displaySku = selectedVariant?.sku ?? product.productCode;
  const mediaList = product.media;
  const activeMedia = mediaList[activeMediaIndex] ?? null;
  const primaryImageUrl =
    mediaList.find((m) => m.type === "IMAGE")?.url ?? null;

  // Lightbox modal control
  useEffect(() => {
    const dialog = lightboxRef.current;
    if (!dialog) return;

    if (lightboxOpen && !dialog.open) {
      dialog.showModal();
    } else if (!lightboxOpen && dialog.open) {
      dialog.close();
    }
  }, [lightboxOpen]);

  // Safari fallback for closedby="any"
  useEffect(() => {
    const dialog = lightboxRef.current;
    if (!dialog) return;
    if (
      typeof HTMLDialogElement !== "undefined" &&
      !("closedBy" in HTMLDialogElement.prototype)
    ) {
      const handleClick = (event: MouseEvent) => {
        if (event.target !== dialog) return;
        const rect = dialog.getBoundingClientRect();
        const isInside =
          rect.top <= event.clientY &&
          event.clientY <= rect.top + rect.height &&
          rect.left <= event.clientX &&
          event.clientX <= rect.left + rect.width;
        if (!isInside) dialog.close();
      };
      dialog.addEventListener("click", handleClick);
      return () => dialog.removeEventListener("click", handleClick);
    }
  }, []);

  const ctaLabel =
    product.fulfillmentMode === "PRE_BOOK"
      ? "Pre-Book Now"
      : product.fulfillmentMode === "OUT_OF_STOCK"
        ? "Notify Me When Back"
        : "Add to Cart";

  const variantOutOfStock =
    product.fulfillmentMode === "IN_STOCK" &&
    selectedVariant !== null &&
    selectedVariant.stockQty <= 0;

  const isUnavailable =
    product.fulfillmentMode === "OUT_OF_STOCK" || variantOutOfStock;

  function handlePrimaryAction() {
    if (isUnavailable) {
      setNotifyOpen(true);
      return;
    }
    if (!selectedVariant) return;
    addToCart(
      {
        productId: product.id,
        variantId: selectedVariant.id,
        slug: product.slug,
        name: product.name,
        brandName: product.brand.name,
        categorySlug: product.category.slug,
        variantLabel: selectedVariant.label,
        sku: selectedVariant.sku,
        unitPriceBdt: effectivePrice,
        imageUrl: primaryImageUrl,
        itemFulfillmentMode:
          product.fulfillmentMode === "PRE_BOOK" ? "PRE_BOOK" : "IN_STOCK",
        preBookEtaText: product.preBookEtaText,
        maxStockQty:
          product.fulfillmentMode === "IN_STOCK"
            ? selectedVariant.stockQty
            : null,
      },
      1
    );
  }

  return (
    <div className="grid gap-8 lg:grid-cols-12 lg:gap-10">
      {/* Left: Media Gallery */}
      <div className="space-y-3 lg:col-span-6">
        <div className="relative overflow-hidden rounded-3xl border border-zinc-200 bg-white dark:border-zinc-800">
          {activeMedia?.type === "VIDEO" ? (
            <div className="aspect-square w-full bg-zinc-950">
              <video
                key={activeMedia.id}
                src={activeMedia.url}
                controls
                preload="metadata"
                className="h-full w-full object-contain"
              >
                Your browser does not support video playback.
              </video>
            </div>
          ) : (
            <div className="group relative aspect-square w-full">
              <ProductVisual
                src={activeMedia?.url ?? null}
                alt={product.name}
                categorySlug={product.category.slug}
                brandName={product.brand.name}
                priority
                className="h-full w-full"
                imgClassName="h-full w-full object-contain p-6 transition-transform duration-300 group-hover:scale-[1.04]"
              />
              {activeMedia && (
                <button
                  type="button"
                  onClick={() => setLightboxOpen(true)}
                  aria-label={`Zoom image of ${product.name}`}
                  className="absolute inset-0 cursor-zoom-in rounded-3xl focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-zinc-900"
                />
              )}
            </div>
          )}

          {discountPct !== null && (
            <div className="pointer-events-none absolute left-4 top-4">
              <SavingsBadge percent={discountPct} />
            </div>
          )}

          {activeMedia?.type === "IMAGE" && (
            <button
              type="button"
              onClick={() => setLightboxOpen(true)}
              aria-label="Open full-screen image zoom"
              className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-white/90 px-3 py-1.5 text-xs font-medium text-zinc-700 shadow-xs backdrop-blur-xs transition hover:bg-white hover:text-zinc-900 dark:border-zinc-800 dark:bg-zinc-900/90 dark:text-zinc-300 dark:hover:text-zinc-100"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="h-3.5 w-3.5" aria-hidden="true">
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5M11 8v6M8 11h6" strokeLinecap="round" />
              </svg>
              Zoom
            </button>
          )}
        </div>

        {/* Thumbnail Strip */}
        {mediaList.length > 1 && (
          <div className="flex gap-2.5 overflow-x-auto pb-1">
            {mediaList.map((item, idx) => {
              const selected = idx === activeMediaIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveMediaIndex(idx)}
                  aria-label={
                    item.type === "VIDEO"
                      ? `View video ${idx + 1}`
                      : `View image ${idx + 1}`
                  }
                  aria-current={selected ? "true" : undefined}
                  className={`relative h-18 w-18 shrink-0 overflow-hidden rounded-xl border bg-white transition ${
                    selected
                      ? "border-zinc-900 ring-2 ring-zinc-900/15 dark:ring-zinc-100/25"
                      : "border-zinc-200 opacity-75 hover:opacity-100 dark:border-zinc-800"
                  }`}
                >
                  {item.type === "VIDEO" ? (
                    <span className="flex h-full w-full flex-col items-center justify-center bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900">
                      <svg viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5" aria-hidden="true">
                        <path d="M8 5v14l11-7z" />
                      </svg>
                      <span className="mt-0.5 text-[9px] font-semibold uppercase tracking-wide">
                        Video
                      </span>
                    </span>
                  ) : (
                    <img
                      src={item.url}
                      alt={`${product.name} thumbnail ${idx + 1}`}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-contain p-1.5"
                    />
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Right: Summary & Actions */}
      <div className="flex flex-col lg:col-span-6">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/products?brand=${encodeURIComponent(product.brand.slug)}`}
            className="inline-flex items-center rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-semibold uppercase tracking-wider text-zinc-800 transition hover:border-zinc-400 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-zinc-600"
          >
            {product.brand.name}
          </Link>
          <Link
            href={`/products?category=${encodeURIComponent(product.category.slug)}`}
            className="text-xs font-medium text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
          >
            {product.category.name}
          </Link>
        </div>

        <h1 className="mt-3 text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl dark:text-zinc-100">
          {product.name}
        </h1>

        {/* Meta Row: Stock + SKU */}
        <div className="mt-3 flex flex-wrap items-center gap-2.5">
          <StatusBadge
            mode={variantOutOfStock ? "OUT_OF_STOCK" : product.fulfillmentMode}
            etaText={product.preBookEtaText}
            size="md"
          />
          <span className="inline-flex items-center gap-1 rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-1 font-mono text-xs text-zinc-600 dark:border-zinc-800 dark:bg-zinc-800/60 dark:text-zinc-400">
            SKU: <strong className="text-zinc-900 dark:text-zinc-100">{displaySku}</strong>
          </span>
          {product.fulfillmentMode === "IN_STOCK" &&
            selectedVariant &&
            selectedVariant.stockQty > 0 && (
              <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                {selectedVariant.stockQty <= 3
                  ? `Only ${selectedVariant.stockQty} left`
                  : `${selectedVariant.stockQty} available`}
              </span>
            )}
        </div>

        {/* Rating summary jump link */}
        {product.reviewSummary.count > 0 && (
          <a
            href="#reviews"
            className="mt-2.5 inline-flex w-fit items-center gap-1.5 text-xs font-medium text-zinc-700 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-zinc-100"
          >
            <span className="text-amber-500" aria-hidden="true">
              &#9733;
            </span>
            <span className="font-semibold">{product.reviewSummary.average}</span>
            <span className="text-zinc-500 dark:text-zinc-400">
              ({product.reviewSummary.count}{" "}
              {product.reviewSummary.count === 1 ? "review" : "reviews"})
            </span>
          </a>
        )}

        {/* Pricing */}
        <div className="mt-5 rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex flex-wrap items-baseline gap-3">
            <span className="font-mono text-3xl font-bold text-zinc-900 tabular-nums dark:text-zinc-100">
              {formatBdtPrice(effectivePrice)}
            </span>
            {compareAt !== null && (
              <span className="font-mono text-base text-zinc-400 line-through tabular-nums dark:text-zinc-500">
                {formatBdtPrice(compareAt)}
              </span>
            )}
            {discountPct !== null && <SavingsBadge percent={discountPct} />}
          </div>
          {product.fulfillmentMode === "PRE_BOOK" && product.preBookEtaText && (
            <p className="mt-2 text-xs font-medium text-amber-800 dark:text-amber-300">
              Estimated Arrival: {product.preBookEtaText}. Confirmed via phone
              before sourcing.
            </p>
          )}
        </div>

        {/* Variant Selector */}
        {product.variants.length > 0 && (
          <div className="mt-5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Select Variant
              </p>
              {selectedVariant && selectedVariant.warrantyMonths > 0 && (
                <span className="text-xs text-zinc-500 dark:text-zinc-400">
                  {selectedVariant.warrantyMonths} months warranty
                </span>
              )}
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              {product.variants.map((variant) => {
                const isSelected = selectedVariant?.id === variant.id;
                const vPrice = getEffectivePrice(
                  product.regularPrice,
                  product.salePrice,
                  variant.priceOverride
                );
                return (
                  <button
                    key={variant.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setSelectedVariantId(variant.id)}
                    className={`flex flex-col items-start rounded-xl border p-3 text-left transition ${
                      isSelected
                        ? "border-zinc-900 bg-zinc-900 text-white shadow-xs dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900"
                        : "border-zinc-200 bg-white text-zinc-900 hover:border-zinc-400 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:border-zinc-600"
                    }`}
                  >
                    <span className="text-xs font-semibold leading-snug">
                      {variant.label}
                    </span>
                    <div className="mt-1 flex w-full items-center justify-between gap-2">
                      <span
                        className={`font-mono text-xs tabular-nums ${
                          isSelected
                            ? "text-zinc-200 dark:text-zinc-700"
                            : "text-zinc-600 dark:text-zinc-400"
                        }`}
                      >
                        {formatBdtPrice(vPrice)}
                      </span>
                      <span
                        className={`text-[10px] font-medium ${
                          isSelected
                            ? "text-zinc-300 dark:text-zinc-600"
                            : "text-zinc-500 dark:text-zinc-400"
                        }`}
                      >
                        {product.fulfillmentMode === "PRE_BOOK"
                          ? variant.preBookLimit
                            ? `Quota: ${variant.preBookLimit}`
                            : "Pre-Book"
                          : product.fulfillmentMode === "OUT_OF_STOCK" ||
                              variant.stockQty <= 0
                            ? "Out of Stock"
                            : `${variant.stockQty} in stock`}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Key Features */}
        {product.keyFeatures.length > 0 && (
          <div className="mt-6">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Key Features
            </h2>
            <ul className="mt-2.5 space-y-2 text-sm text-zinc-700 dark:text-zinc-300">
              {product.keyFeatures.slice(0, 6).map((feature, idx) => (
                <li key={idx} className="flex items-start gap-2.5">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2}
                    className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600"
                    aria-hidden="true"
                  >
                    <path
                      d="m5 12 5 5L20 7"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                  <span>{feature}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Primary Actions */}
        <div className="mt-6 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={handlePrimaryAction}
            className={`flex-1 rounded-xl px-5 py-3 text-sm font-semibold transition ${
              product.fulfillmentMode === "PRE_BOOK"
                ? "bg-amber-600 text-white hover:bg-amber-700"
                : isUnavailable
                  ? "border border-zinc-900 bg-white text-zinc-900 hover:bg-zinc-100 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800"
                  : "bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
            }`}
          >
            {variantOutOfStock ? "Notify Me When Back" : ctaLabel}
          </button>

          <button
            type="button"
            aria-pressed={inCompare}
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
                imageUrl: primaryImageUrl,
              })
            }
            className={`inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold transition ${
              inCompare
                ? "border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900"
                : "border-zinc-300 bg-white text-zinc-800 hover:border-zinc-500 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-zinc-500 dark:hover:bg-zinc-800"
            }`}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="h-4 w-4" aria-hidden="true">
              {inCompare ? (
                <path d="m5 12 5 5L20 7" strokeLinecap="round" strokeLinejoin="round" />
              ) : (
                <path d="M4 6h6v12H4zM14 6h6v12h-6z" strokeLinejoin="round" />
              )}
            </svg>
            {inCompare ? "In Compare" : "Add to Compare"}
          </button>
        </div>

        {/* Warranty & Authenticity Compact Strip */}
        {(product.warrantyInfo || product.authenticityNote) && (
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            {product.warrantyInfo && (
              <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-800/60">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  Warranty
                </p>
                <p className="mt-1 text-xs font-medium text-zinc-800 dark:text-zinc-200">
                  {product.warrantyInfo}
                </p>
              </div>
            )}
            {product.authenticityNote && (
              <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-800/60">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  Authenticity
                </p>
                <p className="mt-1 text-xs font-medium text-zinc-800 dark:text-zinc-200">
                  {product.authenticityNote}
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Image Zoom Lightbox Dialog */}
      <dialog
        ref={lightboxRef}
        {...({ closedby: "any" } as Record<string, string>)}
        aria-labelledby={lightboxTitleId}
        onClose={() => setLightboxOpen(false)}
        className="m-auto max-h-[92vh] w-[min(94vw,56rem)] overflow-hidden rounded-2xl border border-zinc-200 bg-white p-0 shadow-2xl dark:border-zinc-800 dark:bg-zinc-900"
      >
        <div className="flex items-center justify-between border-b border-zinc-100 px-4 py-3 dark:border-zinc-800">
          <h2 id={lightboxTitleId} className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            {product.name}
          </h2>
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            aria-label="Close image zoom"
            className="rounded-lg border border-zinc-200 px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            Close &times;
          </button>
        </div>
        <div className="flex max-h-[78vh] items-center justify-center bg-zinc-50 p-4 dark:bg-zinc-800/60">
          {activeMedia && activeMedia.type === "IMAGE" && (
            <img
              src={activeMedia.url}
              alt={product.name}
              className="max-h-[72vh] w-auto object-contain"
            />
          )}
        </div>
        {mediaList.filter((m) => m.type === "IMAGE").length > 1 && (
          <div className="flex items-center justify-center gap-2 border-t border-zinc-100 p-3 dark:border-zinc-800">
            {mediaList.map((m, idx) =>
              m.type === "IMAGE" ? (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setActiveMediaIndex(idx)}
                  aria-label={`View image ${idx + 1}`}
                  className={`h-12 w-12 overflow-hidden rounded-lg border bg-white ${
                    idx === activeMediaIndex
                      ? "border-zinc-900 ring-2 ring-zinc-900/20 dark:ring-zinc-100/25"
                      : "border-zinc-200 opacity-70 hover:opacity-100 dark:border-zinc-800"
                  }`}
                >
                  <img
                    src={m.url}
                    alt=""
                    className="h-full w-full object-contain p-1"
                  />
                </button>
              ) : null
            )}
          </div>
        )}
      </dialog>

      {/* Out-of-Stock Notify Me Dialog */}
      <NotifyMeDialog
        open={notifyOpen}
        productId={product.id}
        productName={product.name}
        variantId={selectedVariant?.id ?? null}
        variantLabel={selectedVariant?.label ?? null}
        onClose={() => setNotifyOpen(false)}
      />
    </div>
  );
}
