import { Suspense } from "react";
import Link from "next/link";
import { getActiveCategories } from "@/lib/store-queries";

async function FooterCategories() {
  const categories = await getActiveCategories();
  return (
    <ul className="mt-3 space-y-2 text-sm text-zinc-600 dark:text-zinc-400">
      {categories.map((cat) => (
        <li key={cat.id}>
          <Link
            href={`/products?category=${encodeURIComponent(cat.slug)}`}
            className="transition hover:text-zinc-900 dark:hover:text-zinc-100"
          >
            {cat.name}
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function StoreFooter() {
  return (
    <footer className="mt-auto border-t border-zinc-200 bg-white text-zinc-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-3">
            <Link
              href="/"
              className="inline-flex items-center gap-2 text-lg font-bold tracking-tight text-zinc-900 dark:text-zinc-100"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-zinc-900 text-xs font-bold text-white dark:bg-zinc-100 dark:text-zinc-900">
                B
              </span>
              Buynify
            </Link>
            <p className="text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
              Direct China-to-Bangladesh tech imports and transparent air-cargo
              pre-books. Sealed authenticity checks, IMEI-tracked warranty, and
              nationwide delivery.
            </p>
          </div>

          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-900 dark:text-zinc-100">
              Categories
            </h2>
            <Suspense
              fallback={
                <p className="mt-3 text-sm text-zinc-400">Loading categories...</p>
              }
            >
              <FooterCategories />
            </Suspense>
          </div>

          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-900 dark:text-zinc-100">
              Shop &amp; Tools
            </h2>
            <ul className="mt-3 space-y-2 text-sm text-zinc-600 dark:text-zinc-400">
              <li>
                <Link href="/products" className="transition hover:text-zinc-900">
                  All Products
                </Link>
              </li>
              <li>
                <Link
                  href="/products?availability=IN_STOCK"
                  className="transition hover:text-zinc-900"
                >
                  In-Stock &amp; Ready to Ship
                </Link>
              </li>
              <li>
                <Link
                  href="/products?availability=PRE_BOOK"
                  className="transition hover:text-zinc-900"
                >
                  Open for Pre-Book
                </Link>
              </li>
              <li>
                <Link
                  href="/products?deals=true"
                  className="transition hover:text-zinc-900"
                >
                  Ongoing Offers
                </Link>
              </li>
              <li>
                <Link href="/compare" className="transition hover:text-zinc-900">
                  Compare Products
                </Link>
              </li>
              <li>
                <Link href="/cart" className="transition hover:text-zinc-900">
                  Shopping Cart
                </Link>
              </li>
              <li>
                <Link href="/track" className="transition hover:text-zinc-900">
                  Track Order
                </Link>
              </li>
              <li>
                <Link href="/account" className="transition hover:text-zinc-900">
                  My Orders
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-900 dark:text-zinc-100">
              Contact &amp; Policies
            </h2>
            <ul className="mt-3 space-y-2 text-sm text-zinc-600 dark:text-zinc-400">
              <li>Dhaka, Bangladesh</li>
              <li>
                <a
                  href="https://wa.me/8801700000000"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-zinc-900 underline underline-offset-4 hover:text-zinc-700 dark:text-zinc-100 dark:hover:text-zinc-300"
                >
                  WhatsApp: +880 1700-000000
                </a>
              </li>
              <li>
                <a
                  href="mailto:support@buynify.com"
                  className="transition hover:text-zinc-900"
                >
                  support@buynify.com
                </a>
              </li>
              <li className="pt-2 text-xs text-zinc-500">
                Warranty &amp; Replacement Policy &middot; Pre-Book ETA Guide &middot;
                Order Tracking (Milestone 4)
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-2 border-t border-zinc-100 pt-6 text-xs text-zinc-500 dark:border-zinc-800 dark:text-zinc-400 sm:flex-row sm:items-center">
          <p>&copy; 2026 Buynify. All rights reserved.</p>
          <p>Authentic imports sourced directly from trusted China suppliers.</p>
        </div>
      </div>
    </footer>
  );
}
