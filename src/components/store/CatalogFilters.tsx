"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { PublicBrandOption, PublicCategoryCard } from "@/lib/store-types";

export interface ActiveCatalogFilters {
  q: string;
  category: string;
  brand: string;
  availability: string;
  minPrice: string;
  maxPrice: string;
  sort: string;
  deals: boolean;
}

interface CatalogShellProps {
  categories: PublicCategoryCard[];
  brands: PublicBrandOption[];
  filters: ActiveCatalogFilters;
  totalResults: number;
  children: React.ReactNode;
}

export function CatalogShell({
  categories,
  brands,
  filters,
  totalResults,
  children,
}: CatalogShellProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [mobileOpen, setMobileOpen] = useState(false);

  const [q, setQ] = useState(filters.q);
  const [minPrice, setMinPrice] = useState(filters.minPrice);
  const [maxPrice, setMaxPrice] = useState(filters.maxPrice);

  function pushParams(overrides: Partial<ActiveCatalogFilters>) {
    const next: ActiveCatalogFilters = {
      q: overrides.q ?? filters.q,
      category: overrides.category ?? filters.category,
      brand: overrides.brand ?? filters.brand,
      availability: overrides.availability ?? filters.availability,
      minPrice: overrides.minPrice ?? filters.minPrice,
      maxPrice: overrides.maxPrice ?? filters.maxPrice,
      sort: overrides.sort ?? filters.sort,
      deals: overrides.deals ?? filters.deals,
    };

    const params = new URLSearchParams();
    if (next.q.trim()) params.set("q", next.q.trim());
    if (next.category) params.set("category", next.category);
    if (next.brand) params.set("brand", next.brand);
    if (next.availability) params.set("availability", next.availability);
    if (next.minPrice.trim()) params.set("minPrice", next.minPrice.trim());
    if (next.maxPrice.trim()) params.set("maxPrice", next.maxPrice.trim());
    if (next.sort && next.sort !== "newest") params.set("sort", next.sort);
    if (next.deals) params.set("deals", "true");

    const qs = params.toString();
    setMobileOpen(false);
    startTransition(() => {
      router.push(qs ? `/products?${qs}` : "/products");
    });
  }

  function handleReset() {
    setQ("");
    setMinPrice("");
    setMaxPrice("");
    setMobileOpen(false);
    startTransition(() => {
      router.push("/products");
    });
  }

  const activeCount = [
    filters.q,
    filters.category,
    filters.brand,
    filters.availability,
    filters.minPrice || filters.maxPrice,
    filters.deals ? "deals" : "",
  ].filter(Boolean).length;

  function renderFilterBody(idPrefix: string) {
    return (
      <div className="space-y-6">
        {/* Search inside filters */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            pushParams({ q });
          }}
          className="space-y-2"
        >
          <label
            htmlFor={`${idPrefix}-q`}
            className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400"
          >
            Search
          </label>
          <div className="flex gap-1.5">
            <input
              id={`${idPrefix}-q`}
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Name, brand, SKU..."
              className="min-w-0 flex-1 rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-sm text-zinc-900 placeholder:text-zinc-400 outline-none focus:border-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-zinc-400"
            />
            <button
              type="submit"
              disabled={isPending}
              className="rounded-lg bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
            >
              Go
            </button>
          </div>
        </form>

        {/* Availability */}
        <fieldset className="space-y-2">
          <legend className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Availability
          </legend>
          <div className="flex flex-col gap-1">
            {[
              { value: "", label: "All Stock States" },
              { value: "IN_STOCK", label: "In Stock" },
              { value: "PRE_BOOK", label: "Pre-Book" },
              { value: "OUT_OF_STOCK", label: "Out of Stock" },
            ].map((opt) => {
              const selected = filters.availability === opt.value;
              return (
                <button
                  key={opt.value || "all"}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => pushParams({ availability: opt.value })}
                  className={`flex items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-sm transition ${
                    selected
                      ? "bg-zinc-900 font-medium text-white dark:bg-zinc-100 dark:text-zinc-900"
                      : "text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
                  }`}
                >
                  <span>{opt.label}</span>
                  {selected && (
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth={2.2}
                      className="h-3.5 w-3.5 shrink-0 opacity-85"
                      aria-hidden="true"
                    >
                      <path
                        d="m5 12 5 5L20 7"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  )}
                </button>
              );
            })}
          </div>

          <label className="mt-2 flex cursor-pointer items-center gap-2 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-2 text-xs font-medium text-zinc-800 dark:border-zinc-800 dark:bg-zinc-800/60 dark:text-zinc-200">
            <input
              type="checkbox"
              checked={filters.deals}
              onChange={(e) => pushParams({ deals: e.target.checked })}
              className="h-4 w-4 rounded border-zinc-300 accent-zinc-900 dark:border-zinc-700"
            />
            Discounted / Offers only
          </label>
        </fieldset>

        {/* Category */}
        <div className="space-y-2">
          <label
            htmlFor={`${idPrefix}-category`}
            className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400"
          >
            Category
          </label>
          <select
            id={`${idPrefix}-category`}
            value={filters.category}
            onChange={(e) => pushParams({ category: e.target.value })}
            className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-zinc-400"
          >
            <option value="">All Categories</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.slug}>
                {cat.name} ({cat.productCount})
              </option>
            ))}
          </select>
        </div>

        {/* Brand */}
        <div className="space-y-2">
          <label
            htmlFor={`${idPrefix}-brand`}
            className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400"
          >
            Brand
          </label>
          <select
            id={`${idPrefix}-brand`}
            value={filters.brand}
            onChange={(e) => pushParams({ brand: e.target.value })}
            className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-zinc-400"
          >
            <option value="">All Brands</option>
            {brands.map((brand) => (
              <option key={brand.id} value={brand.slug}>
                {brand.name} ({brand.productCount})
              </option>
            ))}
          </select>
        </div>

        {/* Price Range */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            pushParams({ minPrice, maxPrice });
          }}
          className="space-y-2"
        >
          <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Price Range (BDT)
          </p>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor={`${idPrefix}-min-price`} className="sr-only">
                Minimum price in BDT
              </label>
              <input
                id={`${idPrefix}-min-price`}
                type="number"
                min={0}
                inputMode="numeric"
                value={minPrice}
                onChange={(e) => setMinPrice(e.target.value)}
                placeholder="Min ৳"
                className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 font-mono text-sm text-zinc-900 outline-none focus:border-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-zinc-400"
              />
            </div>
            <div>
              <label htmlFor={`${idPrefix}-max-price`} className="sr-only">
                Maximum price in BDT
              </label>
              <input
                id={`${idPrefix}-max-price`}
                type="number"
                min={0}
                inputMode="numeric"
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
                placeholder="Max ৳"
                className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 font-mono text-sm text-zinc-900 outline-none focus:border-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-zinc-400"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={isPending}
            className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-800 transition hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            Apply Price
          </button>
        </form>

        {activeCount > 0 && (
          <button
            type="button"
            onClick={handleReset}
            className="w-full rounded-lg px-3 py-2 text-xs font-semibold text-zinc-600 underline underline-offset-4 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
          >
            Reset all filters ({activeCount})
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block">
        <div className="sticky top-36 rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="mb-4 flex items-center justify-between border-b border-zinc-100 pb-3 dark:border-zinc-800">
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Filters</h2>
            {isPending && (
              <span className="text-xs text-zinc-400 dark:text-zinc-500">Updating...</span>
            )}
          </div>
          {renderFilterBody("desktop")}
        </div>
      </aside>

      {/* Main Column */}
      <div className="min-w-0 flex-1 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-200 bg-white px-4 py-3 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-expanded={mobileOpen}
              aria-controls="mobile-catalog-filters"
              onClick={() => setMobileOpen((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-800 hover:bg-zinc-50 lg:hidden dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="h-4 w-4" aria-hidden="true">
                <path d="M4 6h16M7 12h10M10 18h4" strokeLinecap="round" />
              </svg>
              Filters
              {activeCount > 0 && (
                <span className="rounded-full bg-zinc-900 px-1.5 py-0.5 font-mono text-[10px] leading-none text-white dark:bg-zinc-100 dark:text-zinc-900">
                  {activeCount}
                </span>
              )}
            </button>

            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              Showing{" "}
              <strong className="font-semibold text-zinc-900 dark:text-zinc-100">
                {totalResults}
              </strong>{" "}
              {totalResults === 1 ? "product" : "products"}
              {isPending && (
                <span className="ml-2 text-xs text-zinc-400 dark:text-zinc-500">Updating...</span>
              )}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <label
              htmlFor="catalog-sort"
              className="text-xs font-medium text-zinc-500 dark:text-zinc-400"
            >
              Sort
            </label>
            <select
              id="catalog-sort"
              value={filters.sort}
              onChange={(e) => pushParams({ sort: e.target.value })}
              className="rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-800 outline-none focus:border-zinc-900 sm:text-sm dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:focus:border-zinc-400"
            >
              <option value="newest">Newest</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
            </select>
          </div>
        </div>

        {/* Mobile Filters Panel */}
        {mobileOpen && (
          <div
            id="mobile-catalog-filters"
            className="rounded-2xl border border-zinc-200 bg-white p-4 lg:hidden dark:border-zinc-800 dark:bg-zinc-900"
          >
            {renderFilterBody("mobile")}
          </div>
        )}

        {/* Active Filter Chips */}
        {activeCount > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            {filters.q && (
              <button
                type="button"
                onClick={() => {
                  setQ("");
                  pushParams({ q: "" });
                }}
                className="inline-flex items-center gap-1.5 rounded-full border border-zinc-300 bg-white px-3 py-1 text-xs font-medium text-zinc-800 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                Query: &ldquo;{filters.q}&rdquo; &times;
              </button>
            )}
            {filters.category && (
              <button
                type="button"
                onClick={() => pushParams({ category: "" })}
                className="inline-flex items-center gap-1.5 rounded-full border border-zinc-300 bg-white px-3 py-1 text-xs font-medium text-zinc-800 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                {categories.find((c) => c.slug === filters.category)?.name ??
                  filters.category}{" "}
                &times;
              </button>
            )}
            {filters.brand && (
              <button
                type="button"
                onClick={() => pushParams({ brand: "" })}
                className="inline-flex items-center gap-1.5 rounded-full border border-zinc-300 bg-white px-3 py-1 text-xs font-medium text-zinc-800 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                {brands.find((b) => b.slug === filters.brand)?.name ??
                  filters.brand}{" "}
                &times;
              </button>
            )}
            {filters.availability && (
              <button
                type="button"
                onClick={() => pushParams({ availability: "" })}
                className="inline-flex items-center gap-1.5 rounded-full border border-zinc-300 bg-white px-3 py-1 text-xs font-medium text-zinc-800 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                {filters.availability.replaceAll("_", " ")} &times;
              </button>
            )}
            {filters.deals && (
              <button
                type="button"
                onClick={() => pushParams({ deals: false })}
                className="inline-flex items-center gap-1.5 rounded-full border border-zinc-300 bg-white px-3 py-1 text-xs font-medium text-zinc-800 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                Ongoing Offers &times;
              </button>
            )}
            {(filters.minPrice || filters.maxPrice) && (
              <button
                type="button"
                onClick={() => {
                  setMinPrice("");
                  setMaxPrice("");
                  pushParams({ minPrice: "", maxPrice: "" });
                }}
                className="inline-flex items-center gap-1.5 rounded-full border border-zinc-300 bg-white px-3 py-1 text-xs font-medium text-zinc-800 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                ৳{filters.minPrice || "0"} – ৳{filters.maxPrice || "∞"} &times;
              </button>
            )}
          </div>
        )}

        <div className={isPending ? "opacity-60 transition-opacity" : ""}>
          {children}
        </div>
      </div>
    </div>
  );
}
