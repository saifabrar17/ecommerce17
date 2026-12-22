"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import type { PublicCategoryCard } from "@/lib/store-types";
import { useCompare } from "@/components/store/CompareProvider";
import { useCart } from "@/components/store/CartProvider";
import { useIsHydrated } from "@/lib/use-is-hydrated";
import { ThemeToggle } from "@/components/theme/ThemeToggle";

interface StoreHeaderClientProps {
  categories: PublicCategoryCard[];
  accountSlot: React.ReactNode;
}

export function StoreHeaderClient({
  categories,
  accountSlot,
}: StoreHeaderClientProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { items } = useCompare();
  const { itemCount: cartCount } = useCart();
  const hydrated = useIsHydrated();
  const [query, setQuery] = useState("");
  const [menuOpenForPath, setMenuOpenForPath] = useState<string | null>(null);
  const mobileMenuOpen = menuOpenForPath === pathname;

  function handleSearch(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmed = query.trim();
    const href = trimmed
      ? `/products?q=${encodeURIComponent(trimmed)}`
      : "/products";
    router.push(href);
  }

  const compareHref =
    hydrated && items.length > 0
      ? `/compare?ids=${encodeURIComponent(items.map((i) => i.id).join(","))}`
      : "/compare";

  return (
    <header className="sticky top-0 z-30 border-b border-zinc-200 bg-white/95 backdrop-blur-md dark:border-zinc-800 dark:bg-zinc-900/95">
      {/* Top utility announcement bar */}
      <div className="bg-zinc-900 text-zinc-100 dark:bg-zinc-950">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-1.5 text-[11px] sm:px-6">
          <p className="truncate font-medium">
            Authentic China-to-Bangladesh tech &middot; Transparent Pre-Book ETAs &middot; Nationwide delivery
          </p>
          <a
            href="https://wa.me/8801700000000"
            target="_blank"
            rel="noopener noreferrer"
            className="hidden shrink-0 font-medium text-zinc-300 transition hover:text-white sm:inline-block"
          >
            WhatsApp: +880 1700-000000
          </a>
        </div>
      </div>

      {/* Main row */}
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:gap-5 sm:px-6">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            aria-expanded={mobileMenuOpen}
            aria-controls="store-mobile-nav"
            aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
            onClick={() =>
              setMenuOpenForPath((prev) => (prev === pathname ? null : pathname))
            }
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800 lg:hidden"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="h-5 w-5" aria-hidden="true">
              {mobileMenuOpen ? (
                <path d="M18 6 6 18M6 6l12 12" strokeLinecap="round" />
              ) : (
                <path d="M4 7h16M4 12h16M4 17h16" strokeLinecap="round" />
              )}
            </svg>
          </button>

          <Link
            href="/"
            className="flex items-center gap-2 text-lg font-bold tracking-tight text-zinc-900 dark:text-zinc-100"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-900 text-sm font-bold text-white dark:bg-zinc-100 dark:text-zinc-900">
              B
            </span>
            <span>Buynify</span>
          </Link>
        </div>

        {/* Desktop Search */}
        <form
          onSubmit={handleSearch}
          role="search"
          aria-label="Search products"
          className="hidden max-w-lg flex-1 md:flex"
        >
          <div className="relative flex w-full items-center">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.8}
              className="pointer-events-none absolute left-3 h-4 w-4 text-zinc-400"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" strokeLinecap="round" />
            </svg>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search phones, speakers, Anker, SKU..."
              aria-label="Search catalog"
              className="w-full rounded-xl border border-zinc-300 bg-zinc-50 py-2 pl-9 pr-20 text-sm text-zinc-900 placeholder:text-zinc-400 outline-none transition focus:border-zinc-900 focus:bg-white dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:focus:border-zinc-400 dark:focus:bg-zinc-900"
            />
            <button
              type="submit"
              className="absolute right-1.5 rounded-lg bg-zinc-900 px-3 py-1 text-xs font-semibold text-white transition hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
            >
              Search
            </button>
          </div>
        </form>

        {/* Actions */}
        <div className="flex items-center gap-2">
          <Link
            href="/cart"
            aria-current={pathname === "/cart" ? "page" : undefined}
            className={`relative inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-2 text-xs font-medium transition sm:px-3 sm:text-sm ${
              pathname === "/cart"
                ? "border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900"
                : "border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100 hover:text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800 dark:hover:text-white"
            }`}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="h-4 w-4" aria-hidden="true">
              <path d="M6 6h15l-1.5 9h-12z" strokeLinejoin="round" />
              <circle cx="9" cy="20" r="1.3" />
              <circle cx="18" cy="20" r="1.3" />
              <path d="M6 6 5 3H2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span className="hidden sm:inline">Cart</span>
            {hydrated && cartCount > 0 && (
              <span
                className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1 font-mono text-[10px] font-bold leading-none ${
                  pathname === "/cart"
                    ? "bg-white text-zinc-900 dark:bg-zinc-900 dark:text-white"
                    : "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                }`}
              >
                {cartCount}
              </span>
            )}
          </Link>

          <Link
            href={compareHref}
            aria-current={pathname === "/compare" ? "page" : undefined}
            className={`relative inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-2 text-xs font-medium transition sm:px-3 sm:text-sm ${
              pathname === "/compare"
                ? "border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900"
                : "border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100 hover:text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800 dark:hover:text-white"
            }`}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="h-4 w-4" aria-hidden="true">
              <path d="M4 6h6v12H4zM14 6h6v12h-6z" strokeLinejoin="round" />
            </svg>
            <span className="hidden sm:inline">Compare</span>
            {hydrated && items.length > 0 && (
              <span
                className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1 font-mono text-[10px] font-bold leading-none ${
                  pathname === "/compare"
                    ? "bg-white text-zinc-900 dark:bg-zinc-900 dark:text-white"
                    : "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                }`}
              >
                {items.length}
              </span>
            )}
          </Link>

          <ThemeToggle />

          {accountSlot}
        </div>
      </div>

      {/* Mobile Search Row */}
      <div className="border-t border-zinc-100 px-4 py-2 dark:border-zinc-800 md:hidden">
        <form onSubmit={handleSearch} role="search" aria-label="Search products mobile" className="relative flex items-center">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.8}
            className="pointer-events-none absolute left-3 h-4 w-4 text-zinc-400"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" strokeLinecap="round" />
          </svg>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search phones, Anker, Ugreen..."
            aria-label="Search catalog mobile"
            className="w-full rounded-xl border border-zinc-300 bg-zinc-50 py-1.5 pl-9 pr-16 text-sm text-zinc-900 placeholder:text-zinc-400 outline-none focus:border-zinc-900 focus:bg-white"
          />
          <button
            type="submit"
            className="absolute right-1 rounded-lg bg-zinc-900 px-2.5 py-1 text-xs font-semibold text-white"
          >
            Go
          </button>
        </form>
      </div>

      {/* Desktop Category Nav */}
      <nav
        aria-label="Primary"
        className="hidden border-t border-zinc-100 bg-white dark:border-zinc-800 dark:bg-zinc-900 lg:block"
      >
        <div className="mx-auto flex max-w-7xl items-center gap-1 overflow-x-auto px-6 py-2">
          <Link
            href="/products"
            aria-current={pathname === "/products" ? "page" : undefined}
            className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              pathname === "/products"
                ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                : "text-zinc-700 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white"
            }`}
          >
            All Products
          </Link>
          <Link
            href="/products?availability=PRE_BOOK"
            className="shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium text-amber-800 transition hover:bg-amber-50 dark:text-amber-300 dark:hover:bg-amber-950/50"
          >
            Pre-Book Deals
          </Link>
          <Link
            href="/track"
            className="shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white"
          >
            Track Order
          </Link>
          <span className="mx-1 h-4 w-px shrink-0 bg-zinc-200 dark:bg-zinc-700" aria-hidden="true" />
          {categories.map((cat) => (
            <Link
              key={cat.id}
              href={`/products?category=${encodeURIComponent(cat.slug)}`}
              className="shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium text-zinc-600 transition hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white"
            >
              {cat.name}
            </Link>
          ))}
        </div>
      </nav>

      {/* Mobile Drawer Nav */}
      {mobileMenuOpen && (
        <nav
          id="store-mobile-nav"
          aria-label="Mobile navigation"
          className="border-t border-zinc-200 bg-white px-4 py-3 dark:border-zinc-800 dark:bg-zinc-900 lg:hidden"
        >
          <div className="flex flex-col gap-1">
            <Link
              href="/products"
              aria-current={pathname === "/products" ? "page" : undefined}
              className="rounded-lg px-3 py-2 text-sm font-semibold text-zinc-900 hover:bg-zinc-100 dark:text-zinc-100 dark:hover:bg-zinc-800"
            >
              All Products
            </Link>
            <Link
              href="/products?availability=IN_STOCK"
              className="rounded-lg px-3 py-2 text-sm font-medium text-emerald-800 hover:bg-emerald-50 dark:text-emerald-300 dark:hover:bg-emerald-950/50"
            >
              In-Stock &amp; Ready to Ship
            </Link>
            <Link
              href="/products?availability=PRE_BOOK"
              className="rounded-lg px-3 py-2 text-sm font-medium text-amber-800 hover:bg-amber-50 dark:text-amber-300 dark:hover:bg-amber-950/50"
            >
              Open for Pre-Book
            </Link>
            <Link
              href="/products?deals=true"
              className="rounded-lg px-3 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              Ongoing Offers
            </Link>
            <Link
              href="/track"
              className="rounded-lg px-3 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              Track Order
            </Link>
            <Link
              href="/account"
              className="rounded-lg px-3 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              My Orders
            </Link>
          </div>

          <div className="mt-3 border-t border-zinc-100 pt-3 dark:border-zinc-800">
            <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
              Categories
            </p>
            <div className="grid grid-cols-2 gap-1">
              {categories.map((cat) => (
                <Link
                  key={cat.id}
                  href={`/products?category=${encodeURIComponent(cat.slug)}`}
                  className="rounded-lg px-3 py-2 text-sm text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
                >
                  {cat.name}
                </Link>
              ))}
            </div>
          </div>
        </nav>
      )}
    </header>
  );
}
