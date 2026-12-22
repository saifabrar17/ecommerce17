"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type {
  CompareProductData,
  CompareTemplateRow,
  PublicCategoryCard,
} from "@/lib/store-types";
import {
  formatBdtPrice,
  getCompareAtPrice,
  getDiscountPercent,
  getEffectivePrice,
  getFulfillmentLabel,
} from "@/lib/store-utils";
import { useCompare } from "@/components/store/CompareProvider";
import { useCart } from "@/components/store/CartProvider";
import { useIsHydrated } from "@/lib/use-is-hydrated";
import { ProductVisual } from "@/components/store/ProductVisual";
import { SavingsBadge, StatusBadge } from "@/components/store/StatusBadge";
import { useToast } from "@/components/admin/ToastProvider";

interface CompareViewClientProps {
  products: CompareProductData[];
  templates: CompareTemplateRow[];
  categoryMismatch: boolean;
  primaryCategory: { id: string; name: string; slug: string } | null;
  categories: PublicCategoryCard[];
  hasUrlIds: boolean;
}

function normalizeVal(value: string | undefined | null): string {
  return (value ?? "").trim().toLowerCase().replace(/\s+/g, " ");
}

function hasRowDifference(values: string[]): boolean {
  if (values.length <= 1) return false;
  const first = normalizeVal(values[0]);
  return values.some((v) => normalizeVal(v) !== first);
}

export function CompareViewClient({
  products,
  templates,
  categoryMismatch,
  primaryCategory,
  categories,
  hasUrlIds,
}: CompareViewClientProps) {
  const router = useRouter();
  const { items, removeItem, clearAll, replaceAll } = useCompare();
  const { addItem: addToCart } = useCart();
  const hydrated = useIsHydrated();
  const { showToast } = useToast();
  const [addingId, setAddingId] = useState<string | null>(null);

  async function handleAddCompareItemToCart(productId: string) {
    setAddingId(productId);
    try {
      const res = await fetch(
        `/api/store/cart-item?productId=${encodeURIComponent(productId)}`
      );
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Could not add item to cart.", "error");
        return;
      }
      addToCart(data.item, 1);
    } catch {
      showToast("Network error adding item to cart.", "error");
    } finally {
      setAddingId(null);
    }
  }

  const [highlightDiffs, setHighlightDiffs] = useState(true);
  const [onlyDiffs, setOnlyDiffs] = useState(false);
  const [showCompactBar, setShowCompactBar] = useState(false);
  const [headerHeight, setHeaderHeight] = useState(112);

  const tableHeaderRef = useRef<HTMLTableSectionElement>(null);
  const tableScrollRef = useRef<HTMLDivElement>(null);
  const compactScrollRef = useRef<HTMLDivElement>(null);
  const tableColRefs = useRef<Array<HTMLTableCellElement | null>>([]);
  const [colWidths, setColWidths] = useState<{ label: number; cols: number[] }>(
    { label: 208, cols: [] }
  );

  // Track global sticky header height and show compact bar once the product cards scroll past it.
  useEffect(() => {
    if (products.length === 0) return;

    const headerEl = document.querySelector("header");
    let observer: IntersectionObserver | null = null;
    let resizeObs: ResizeObserver | null = null;

    const setupObserver = (topOffset: number) => {
      observer?.disconnect();
      if (!tableHeaderRef.current) return;
      observer = new IntersectionObserver(
        ([entry]) => {
          setShowCompactBar(
            !entry.isIntersecting && entry.boundingClientRect.bottom <= topOffset + 4
          );
        },
        {
          rootMargin: `-${Math.ceil(topOffset)}px 0px 0px 0px`,
          threshold: 0,
        }
      );
      observer.observe(tableHeaderRef.current);
    };

    const measure = () => {
      const h = headerEl ? Math.round(headerEl.getBoundingClientRect().height) : 112;
      setHeaderHeight(h);
      setupObserver(h);

      const widths = tableColRefs.current
        .slice(0, products.length + 1)
        .map((el) => (el ? el.getBoundingClientRect().width : 0));
      if (widths.length > 1 && widths[0] > 0) {
        setColWidths({
          label: widths[0],
          cols: widths.slice(1),
        });
      }
    };

    measure();
    if (typeof ResizeObserver !== "undefined") {
      resizeObs = new ResizeObserver(measure);
      if (headerEl) resizeObs.observe(headerEl);
      if (tableScrollRef.current) resizeObs.observe(tableScrollRef.current);
    }
    window.addEventListener("resize", measure);

    return () => {
      observer?.disconnect();
      resizeObs?.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [products.length]);

  // Keep compact bar horizontally aligned with the comparison table on scroll.
  useEffect(() => {
    const tableEl = tableScrollRef.current;
    const compactEl = compactScrollRef.current;
    if (!tableEl || !compactEl) return;

    compactEl.scrollLeft = tableEl.scrollLeft;

    const syncFromTable = () => {
      if (compactEl.scrollLeft !== tableEl.scrollLeft) {
        compactEl.scrollLeft = tableEl.scrollLeft;
      }
    };
    const syncFromCompact = () => {
      if (tableEl.scrollLeft !== compactEl.scrollLeft) {
        tableEl.scrollLeft = compactEl.scrollLeft;
      }
    };

    tableEl.addEventListener("scroll", syncFromTable, { passive: true });
    compactEl.addEventListener("scroll", syncFromCompact, { passive: true });
    return () => {
      tableEl.removeEventListener("scroll", syncFromTable);
      compactEl.removeEventListener("scroll", syncFromCompact);
    };
  }, [showCompactBar, products.length]);

  // If user navigated to /compare with no query params but has items in tray, sync URL.
  useEffect(() => {
    if (!hydrated || hasUrlIds || items.length === 0) return;
    const ids = items.map((i) => i.id).join(",");
    router.replace(`/compare?ids=${encodeURIComponent(ids)}`);
  }, [hydrated, hasUrlIds, items, router]);

  // Keep tray aligned when opening a shared /compare?ids=... link directly.
  useEffect(() => {
    if (!hydrated || !hasUrlIds || products.length === 0) return;
    const mapped = products.map((p) => ({
      id: p.id,
      slug: p.slug,
      name: p.name,
      brandName: p.brand.name,
      categoryId: p.category.id,
      categoryName: p.category.name,
      categorySlug: p.category.slug,
      regularPrice: p.regularPrice,
      salePrice: p.salePrice,
      fulfillmentMode: p.fulfillmentMode,
      imageUrl: p.primaryImageUrl,
    }));
    const currentIds = items.map((i) => i.id).join(",");
    const nextIds = mapped.map((i) => i.id).join(",");
    if (currentIds !== nextIds) {
      replaceAll(mapped);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, hasUrlIds, products]);

  const groupedTemplates = useMemo(() => {
    const groups = new Map<string, CompareTemplateRow[]>();
    for (const tpl of templates) {
      const existing = groups.get(tpl.group);
      if (existing) {
        existing.push(tpl);
      } else {
        groups.set(tpl.group, [tpl]);
      }
    }
    return Array.from(groups.entries());
  }, [templates]);

  const overviewRows = useMemo(() => {
    return [
      {
        id: "overview-brand",
        label: "Brand",
        values: products.map((p) => p.brand.name),
      },
      {
        id: "overview-code",
        label: "Product Code",
        values: products.map((p) => p.productCode),
      },
      {
        id: "overview-price",
        label: "Effective Price",
        values: products.map((p) =>
          formatBdtPrice(getEffectivePrice(p.regularPrice, p.salePrice))
        ),
      },
      {
        id: "overview-availability",
        label: "Availability",
        values: products.map((p) =>
          p.fulfillmentMode === "PRE_BOOK" && p.preBookEtaText
            ? `${getFulfillmentLabel(p.fulfillmentMode)} (${p.preBookEtaText})`
            : getFulfillmentLabel(p.fulfillmentMode)
        ),
      },
      {
        id: "overview-warranty",
        label: "Warranty",
        values: products.map((p) =>
          p.warrantyMonths > 0
            ? `${p.warrantyMonths} Months`
            : p.warrantyInfo || "Standard"
        ),
      },
    ];
  }, [products]);

  const totalDiffCount = useMemo(() => {
    if (products.length < 2) return 0;
    let count = 0;
    for (const row of overviewRows) {
      if (hasRowDifference(row.values)) count += 1;
    }
    for (const tpl of templates) {
      const vals = products.map((p) => p.specMap[tpl.id] ?? "—");
      if (hasRowDifference(vals)) count += 1;
    }
    return count;
  }, [products, overviewRows, templates]);

  function handleRemoveProduct(productId: string) {
    removeItem(productId);
    const remaining = products.filter((p) => p.id !== productId);
    if (remaining.length === 0) {
      router.push("/compare");
    } else {
      router.push(
        `/compare?ids=${encodeURIComponent(remaining.map((p) => p.id).join(","))}`
      );
    }
  }

  function handleClear() {
    clearAll();
    router.push("/compare");
  }

  async function handleCopyShareLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      showToast("Shareable compare link copied to clipboard", "success");
    } catch {
      showToast("Copy the URL from your browser address bar to share.", "info");
    }
  }

  if (products.length === 0) {
    return (
      <div className="space-y-8 rounded-3xl border border-dashed border-zinc-300 bg-white px-6 py-14 text-center sm:px-10 dark:border-zinc-700 dark:bg-zinc-900">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} className="h-6 w-6" aria-hidden="true">
            <path d="M4 6h6v12H4zM14 6h6v12h-6z" strokeLinejoin="round" />
          </svg>
        </div>

        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
            No products selected to compare
          </h1>
          <p className="mx-auto mt-2 max-w-md text-sm text-zinc-600 dark:text-zinc-400">
            Add up to 4 products from the same category (2 recommended on mobile)
            using the <strong>Compare</strong> button on any product card or
            detail page.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2.5">
          {categories.map((cat) => (
            <Link
              key={cat.id}
              href={`/products?category=${encodeURIComponent(cat.slug)}`}
              className="rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-2 text-xs font-semibold text-zinc-800 transition hover:border-zinc-400 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-800/60 dark:text-zinc-200 dark:hover:border-zinc-600 dark:hover:bg-zinc-800"
            >
              Browse {cat.name}
            </Link>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Side-by-Side Comparison &middot; {primaryCategory?.name}
          </p>
          <h1
            id="compare-table-caption"
            className="mt-1 text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl dark:text-zinc-100"
          >
            Compare {products.length}{" "}
            {products.length === 1 ? "Product" : "Products"}
          </h1>
          {products.length >= 2 && (
            <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
              {totalDiffCount} key{" "}
              {totalDiffCount === 1 ? "difference" : "differences"} found across{" "}
              {primaryCategory?.name} specifications.
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopyShareLink}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs font-semibold text-zinc-800 transition hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="h-3.5 w-3.5" aria-hidden="true">
              <path d="M10 13a5 5 0 0 0 7.07 0l2.83-2.83a5 5 0 0 0-7.07-7.07L11 4.93" strokeLinecap="round" />
              <path d="M14 11a5 5 0 0 0-7.07 0L4.1 13.83a5 5 0 0 0 7.07 7.07L13 19.07" strokeLinecap="round" />
            </svg>
            Copy Share Link
          </button>

          {primaryCategory && products.length < 4 && (
            <Link
              href={`/products?category=${encodeURIComponent(primaryCategory.slug)}`}
              className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs font-semibold text-zinc-800 transition hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              + Add Another
            </Link>
          )}

          <button
            type="button"
            onClick={handleClear}
            className="rounded-lg px-3 py-2 text-xs font-medium text-zinc-600 hover:bg-zinc-200/60 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
          >
            Clear All
          </button>
        </div>
      </div>

      {categoryMismatch && primaryCategory && (
        <div
          role="status"
          className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900 sm:text-sm dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-200"
        >
          Same-category guardrail: only products from{" "}
          <strong>{primaryCategory.name}</strong> are shown here so specification
          rows align properly.
        </div>
      )}

      {/* Toggles Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-200 bg-white px-4 py-3 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex flex-wrap items-center gap-5">
          <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-zinc-800 dark:text-zinc-200">
            <input
              type="checkbox"
              checked={highlightDiffs}
              onChange={(e) => setHighlightDiffs(e.target.checked)}
              className="h-4 w-4 rounded border-zinc-300 accent-amber-600 dark:border-zinc-700"
            />
            Highlight Differences
          </label>

          <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-zinc-800 dark:text-zinc-200">
            <input
              type="checkbox"
              checked={onlyDiffs}
              disabled={products.length < 2}
              onChange={(e) => setOnlyDiffs(e.target.checked)}
              className="h-4 w-4 rounded border-zinc-300 accent-zinc-900 disabled:opacity-40 dark:border-zinc-700"
            />
            <span className={products.length < 2 ? "text-zinc-400 dark:text-zinc-500" : ""}>
              Show Differences Only
            </span>
          </label>
        </div>

        <span className="text-xs text-zinc-500 dark:text-zinc-400">
          Swipe horizontally on mobile to compare more columns.
        </span>
      </div>

      {/* Compact Sticky Product Summary Bar (appears only after main cards scroll away) */}
      {showCompactBar && (
        <div
          aria-label="Pinned product summary"
          style={{ top: `${headerHeight}px` }}
          className="fixed inset-x-0 z-20 border-b border-zinc-200 bg-white/95 shadow-sm backdrop-blur-md dark:border-zinc-800 dark:bg-zinc-900/95"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <div
              ref={compactScrollRef}
              className="overflow-x-auto border-x border-transparent [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              <div className="flex min-w-[36rem] items-stretch">
                <div
                  style={{ width: colWidths.label ? `${colWidths.label}px` : undefined }}
                  className="sticky left-0 z-10 box-border flex w-40 min-w-[9.5rem] shrink-0 items-center border-r border-zinc-200 bg-zinc-50 px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 sm:w-52 dark:border-zinc-800 dark:bg-zinc-800/60 dark:text-zinc-400"
                >
                  Specification
                </div>
                {products.map((product, idx) => {
                  const effective = getEffectivePrice(
                    product.regularPrice,
                    product.salePrice
                  );
                  const w = colWidths.cols[idx];
                  return (
                    <div
                      key={`compact-${product.id}`}
                      style={{ width: w ? `${w}px` : undefined }}
                      className="box-border flex min-w-[13rem] shrink-0 items-center justify-between gap-2 border-r border-zinc-100 px-4 py-2 last:border-r-0 dark:border-zinc-800"
                    >
                      <Link
                        href={`/products/${product.slug}`}
                        className="flex min-w-0 items-center gap-2.5 group"
                      >
                        <ProductVisual
                          src={product.primaryImageUrl}
                          alt={product.name}
                          categorySlug={product.category.slug}
                          compact
                          className="h-7 w-7 shrink-0 rounded-md border border-zinc-200 dark:border-zinc-800"
                          imgClassName="h-full w-full object-contain p-0.5"
                        />
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-zinc-900 group-hover:underline dark:text-zinc-100">
                            {product.name}
                          </p>
                          <p className="font-mono text-[11px] font-bold text-zinc-700 tabular-nums dark:text-zinc-300">
                            {formatBdtPrice(effective)}
                          </p>
                        </div>
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleRemoveProduct(product.id)}
                        aria-label={`Remove ${product.name}`}
                        className="shrink-0 rounded-full p-1 text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-500 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                      >
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-3.5 w-3.5" aria-hidden="true">
                          <path d="M18 6 6 18M6 6l12 12" strokeLinecap="round" />
                        </svg>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Comparison Matrix (natural page scroll, product images scroll away cleanly) */}
      <div
        ref={tableScrollRef}
        tabIndex={0}
        role="region"
        aria-labelledby="compare-table-caption"
        className="overflow-x-auto rounded-2xl border border-zinc-200 bg-white shadow-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 dark:border-zinc-800 dark:bg-zinc-900 dark:focus-visible:ring-zinc-300"
      >
        <table className="w-full min-w-[36rem] table-fixed border-separate border-spacing-0 text-sm">
          <thead ref={tableHeaderRef}>
            <tr>
              <th
                ref={(el) => {
                  tableColRefs.current[0] = el;
                }}
                scope="col"
                className="sticky left-0 z-10 w-40 min-w-[9.5rem] border-b border-r border-zinc-200 bg-zinc-50 p-4 text-left align-bottom text-xs font-semibold uppercase tracking-wider text-zinc-500 sm:w-52 dark:border-zinc-800 dark:bg-zinc-800/60 dark:text-zinc-400"
              >
                Specification
              </th>
              {products.map((product, idx) => {
                const effective = getEffectivePrice(
                  product.regularPrice,
                  product.salePrice
                );
                const compareAt = getCompareAtPrice(
                  product.regularPrice,
                  effective
                );
                const discountPct = getDiscountPercent(
                  product.regularPrice,
                  effective
                );

                return (
                  <th
                    key={product.id}
                    ref={(el) => {
                      tableColRefs.current[idx + 1] = el;
                    }}
                    scope="col"
                    className="min-w-[13rem] border-b border-r border-zinc-200 bg-white p-4 text-left align-top font-normal last:border-r-0 dark:border-zinc-800 dark:bg-zinc-900"
                  >
                    <div className="flex flex-col gap-3">
                      <div className="flex items-start justify-between gap-2">
                        <StatusBadge mode={product.fulfillmentMode} />
                        <button
                          type="button"
                          onClick={() => handleRemoveProduct(product.id)}
                          aria-label={`Remove ${product.name}`}
                          className="rounded-full p-1 text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-500 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                        >
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-4 w-4" aria-hidden="true">
                            <path d="M18 6 6 18M6 6l12 12" strokeLinecap="round" />
                          </svg>
                        </button>
                      </div>

                      <Link
                        href={`/products/${product.slug}`}
                        className="group block"
                      >
                        <ProductVisual
                          src={product.primaryImageUrl}
                          alt={product.name}
                          categorySlug={product.category.slug}
                          brandName={product.brand.name}
                          compact
                          className="mx-auto aspect-square h-24 w-24 rounded-xl border border-zinc-100 dark:border-zinc-800"
                          imgClassName="h-full w-full object-contain p-2 transition-transform group-hover:scale-105"
                        />
                        <p className="mt-2.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                          {product.brand.name}
                        </p>
                        <p className="mt-0.5 line-clamp-2 text-sm font-semibold text-zinc-900 group-hover:text-zinc-700 dark:text-zinc-100 dark:group-hover:text-zinc-300">
                          {product.name}
                        </p>
                      </Link>

                      <div className="flex flex-wrap items-baseline gap-1.5">
                        <span className="font-mono text-base font-bold text-zinc-900 tabular-nums dark:text-zinc-100">
                          {formatBdtPrice(effective)}
                        </span>
                        {compareAt !== null && (
                          <span className="font-mono text-xs text-zinc-400 line-through tabular-nums dark:text-zinc-500">
                            {formatBdtPrice(compareAt)}
                          </span>
                        )}
                        {discountPct !== null && (
                          <SavingsBadge percent={discountPct} />
                        )}
                      </div>

                      {product.fulfillmentMode === "OUT_OF_STOCK" ? (
                        <Link
                          href={`/products/${product.slug}`}
                          className="block rounded-lg border border-zinc-900 bg-white px-3 py-1.5 text-center text-xs font-semibold text-zinc-900 transition hover:bg-zinc-100 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800"
                        >
                          Notify Me
                        </Link>
                      ) : (
                        <button
                          type="button"
                          disabled={addingId === product.id}
                          onClick={() => handleAddCompareItemToCart(product.id)}
                          className={`block w-full rounded-lg px-3 py-1.5 text-center text-xs font-semibold text-white transition disabled:opacity-60 ${
                            product.fulfillmentMode === "PRE_BOOK"
                              ? "bg-amber-600 hover:bg-amber-700"
                              : "bg-zinc-900 hover:bg-zinc-800"
                          }`}
                        >
                          {addingId === product.id
                            ? "Adding..."
                            : product.fulfillmentMode === "PRE_BOOK"
                              ? "Pre-Book Now"
                              : "Add to Cart"}
                        </button>
                      )}
                    </div>
                  </th>
                );
              })}
            </tr>
          </thead>

          <tbody>
            {/* Overview Group */}
            <tr>
              <th
                scope="colgroup"
                colSpan={products.length + 1}
                className="sticky left-0 border-b border-zinc-200 bg-zinc-100/90 px-4 py-2 text-left text-[11px] font-semibold uppercase tracking-wider text-zinc-600 dark:border-zinc-800 dark:bg-zinc-800/90 dark:text-zinc-400"
              >
                Quick Summary
              </th>
            </tr>
            {overviewRows.map((row) => {
              const isDiff = hasRowDifference(row.values);
              if (onlyDiffs && !isDiff) return null;
              const rowBg =
                highlightDiffs && isDiff ? "bg-amber-50/70" : "bg-white dark:bg-zinc-900";
              return (
                <tr key={row.id} className={rowBg}>
                  <th
                    scope="row"
                    className={`sticky left-0 z-10 border-b border-r border-zinc-100 px-4 py-3 text-left text-xs font-semibold text-zinc-700 sm:text-sm dark:border-zinc-800 dark:text-zinc-300 ${
                      highlightDiffs && isDiff ? "bg-amber-50 dark:bg-amber-950/50" : "bg-zinc-50/80 dark:bg-zinc-800/50"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span>{row.label}</span>
                      {highlightDiffs && isDiff && (
                        <span className="rounded bg-amber-200/80 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-amber-900 dark:text-amber-200">
                          Diff
                        </span>
                      )}
                    </div>
                  </th>
                  {row.values.map((val, idx) => (
                    <td
                      key={`${row.id}-${products[idx].id}`}
                      className="border-b border-r border-zinc-100 px-4 py-3 text-xs font-medium text-zinc-900 last:border-r-0 sm:text-sm dark:border-zinc-800 dark:text-zinc-100"
                    >
                      {val}
                    </td>
                  ))}
                </tr>
              );
            })}

            {/* CategorySpecTemplate Groups */}
            {groupedTemplates.map(([groupName, groupRows]) => {
              const visibleRows = groupRows.filter((tpl) => {
                if (!onlyDiffs) return true;
                const vals = products.map((p) => p.specMap[tpl.id] ?? "—");
                return hasRowDifference(vals);
              });
              if (visibleRows.length === 0) return null;

              return (
                <CompareGroupSection
                  key={groupName}
                  groupName={groupName}
                  rows={visibleRows}
                  products={products}
                  highlightDiffs={highlightDiffs}
                />
              );
            })}

            {/* Key Features Row */}
            <tr>
              <th
                scope="colgroup"
                colSpan={products.length + 1}
                className="sticky left-0 border-b border-zinc-200 bg-zinc-100/90 px-4 py-2 text-left text-[11px] font-semibold uppercase tracking-wider text-zinc-600 dark:border-zinc-800 dark:bg-zinc-800/90 dark:text-zinc-400"
              >
                Highlights
              </th>
            </tr>
            <tr className="bg-white dark:bg-zinc-900">
              <th
                scope="row"
                className="sticky left-0 z-10 border-r border-zinc-100 bg-zinc-50/80 px-4 py-3.5 text-left align-top text-xs font-semibold text-zinc-700 sm:text-sm dark:border-zinc-800 dark:bg-zinc-800/50 dark:text-zinc-300"
              >
                Key Features
              </th>
              {products.map((product) => (
                <td
                  key={`features-${product.id}`}
                  className="border-r border-zinc-100 px-4 py-3.5 align-top last:border-r-0 dark:border-zinc-800"
                >
                  <ul className="space-y-1.5 text-xs text-zinc-700 dark:text-zinc-300">
                    {product.keyFeatures.slice(0, 5).map((feat, idx) => (
                      <li key={idx} className="flex items-start gap-1.5">
                        <span
                          className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-zinc-400"
                          aria-hidden="true"
                        />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}

function CompareGroupSection({
  groupName,
  rows,
  products,
  highlightDiffs,
}: {
  groupName: string;
  rows: CompareTemplateRow[];
  products: CompareProductData[];
  highlightDiffs: boolean;
}) {
  return (
    <>
      <tr>
        <th
          scope="colgroup"
          colSpan={products.length + 1}
          className="sticky left-0 border-b border-zinc-200 bg-zinc-100/90 px-4 py-2 text-left text-[11px] font-semibold uppercase tracking-wider text-zinc-600 dark:border-zinc-800 dark:bg-zinc-800/90 dark:text-zinc-400"
        >
          {groupName}
        </th>
      </tr>
      {rows.map((tpl) => {
        const vals = products.map((p) => p.specMap[tpl.id] ?? "—");
        const isDiff = hasRowDifference(vals);
        const rowBg = highlightDiffs && isDiff ? "bg-amber-50/70" : "bg-white dark:bg-zinc-900";
        return (
          <tr key={tpl.id} className={rowBg}>
            <th
              scope="row"
              className={`sticky left-0 z-10 border-b border-r border-zinc-100 px-4 py-3 text-left text-xs font-semibold text-zinc-700 sm:text-sm dark:border-zinc-800 dark:text-zinc-300 ${
                highlightDiffs && isDiff ? "bg-amber-50 dark:bg-amber-950/50" : "bg-zinc-50/80 dark:bg-zinc-800/50"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span>{tpl.keyName}</span>
                {highlightDiffs && isDiff && (
                  <span className="rounded bg-amber-200/80 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-amber-900 dark:text-amber-200">
                    Diff
                  </span>
                )}
              </div>
            </th>
            {vals.map((val, idx) => (
              <td
                key={`${tpl.id}-${products[idx].id}`}
                className="border-b border-r border-zinc-100 px-4 py-3 text-xs font-medium text-zinc-900 last:border-r-0 sm:text-sm dark:border-zinc-800 dark:text-zinc-100"
              >
                {val}
              </td>
            ))}
          </tr>
        );
      })}
    </>
  );
}
