import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import {
  getActiveCategories,
  getAllBrands,
  getCatalogProducts,
} from "@/lib/store-queries";
import {
  CatalogShell,
  type ActiveCatalogFilters,
} from "@/components/store/CatalogFilters";
import { ProductCard } from "@/components/store/ProductCard";

export async function generateMetadata(
  props: PageProps<"/products">
): Promise<Metadata> {
  const sp = await props.searchParams;
  const q = getFirst(sp.q).trim();
  const category = getFirst(sp.category).trim();
  const brand = getFirst(sp.brand).trim();
  const availability = getFirst(sp.availability).trim().toUpperCase();
  const deals = getFirst(sp.deals) === "true" || getFirst(sp.deals) === "1";

  const [categories, brands] = await Promise.all([
    getActiveCategories(),
    getAllBrands(),
  ]);

  const activeCategory = categories.find((c) => c.slug === category);
  const activeBrand = brands.find((b) => b.slug === brand);

  const title = activeCategory
    ? `${activeCategory.name} in Bangladesh`
    : activeBrand
      ? `${activeBrand.name} Products`
      : availability === "IN_STOCK"
        ? "In-Stock & Ready to Ship"
        : availability === "PRE_BOOK"
          ? "Open for Pre-Book"
          : deals
            ? "Ongoing Offers & Discounted Tech"
            : q
              ? `Search: "${q}"`
              : "Catalog";

  const description =
    "Browse authentic smartphones, audio gear, smart watches, and charging combos — filter by stock status, brand, category, and price in BDT.";

  return {
    title,
    description,
    openGraph: {
      type: "website",
      siteName: "Buynify",
      title: `${title} | Buynify`,
      description,
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} | Buynify`,
      description,
    },
  };
}

function getFirst(val: string | string[] | undefined): string {
  if (Array.isArray(val)) return val[0] ?? "";
  return val ?? "";
}

async function CatalogContent({
  searchParams,
}: {
  searchParams: PageProps<"/products">["searchParams"];
}) {
  const sp = await searchParams;
  const q = getFirst(sp.q);
  const category = getFirst(sp.category);
  const brand = getFirst(sp.brand);
  const availability = getFirst(sp.availability).toUpperCase();
  const minPrice = getFirst(sp.minPrice);
  const maxPrice = getFirst(sp.maxPrice);
  const sortRaw = getFirst(sp.sort);
  const sort =
    sortRaw === "price_asc" || sortRaw === "price_desc" ? sortRaw : "newest";
  const deals = getFirst(sp.deals) === "true" || getFirst(sp.deals) === "1";

  const [categories, brands, products] = await Promise.all([
    getActiveCategories(),
    getAllBrands(),
    getCatalogProducts({
      q,
      category,
      brand,
      availability,
      minPrice,
      maxPrice,
      sort,
      deals: deals ? "true" : undefined,
    }),
  ]);

  const activeCategory = categories.find((c) => c.slug === category);
  const activeBrand = brands.find((b) => b.slug === brand);

  const heading = activeCategory
    ? activeCategory.name
    : activeBrand
      ? `${activeBrand.name} Products`
      : availability === "IN_STOCK"
        ? "In-Stock & Ready to Ship"
        : availability === "PRE_BOOK"
          ? "Open for Pre-Book"
          : availability === "OUT_OF_STOCK"
            ? "Out of Stock (Request Restock)"
            : deals
              ? "Ongoing Offers & Discounted"
              : q
                ? `Search results for "${q}"`
                : "All Products";

  const filterKey = JSON.stringify({
    q,
    category,
    brand,
    availability,
    minPrice,
    maxPrice,
    sort,
    deals,
  });

  const activeFilters: ActiveCatalogFilters = {
    q,
    category,
    brand,
    availability,
    minPrice,
    maxPrice,
    sort,
    deals,
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <div>
        <nav aria-label="Breadcrumb" className="text-xs text-zinc-500 dark:text-zinc-400">
          <ol className="flex flex-wrap items-center gap-1.5">
            <li>
              <Link href="/" className="hover:text-zinc-900 dark:hover:text-zinc-100">
                Home
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            <li>
              <Link href="/products" className="hover:text-zinc-900 dark:hover:text-zinc-100">
                Products
              </Link>
            </li>
            {activeCategory && (
              <>
                <li aria-hidden="true">/</li>
                <li className="font-medium text-zinc-900 dark:text-zinc-100">
                  {activeCategory.name}
                </li>
              </>
            )}
          </ol>
        </nav>

        <h1 className="mt-2 text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl dark:text-zinc-100">
          {heading}
        </h1>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          Showing published items across In-Stock, Pre-Book, and Out-of-Stock
          listings so you can compare specs and check arrival ETAs.
        </p>
      </div>

      <CatalogShell
        key={filterKey}
        categories={categories}
        brands={brands}
        filters={activeFilters}
        totalResults={products.length}
      >
        {products.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-zinc-300 bg-white px-6 py-16 text-center dark:border-zinc-700 dark:bg-zinc-900">
            <p className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
              No products match these filters
            </p>
            <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
              Try clearing a filter, broadening your price range, or searching a
              different keyword.
            </p>
            <Link
              href="/products"
              className="mt-5 inline-flex rounded-xl bg-zinc-900 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
            >
              View All Products
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 sm:gap-4 xl:grid-cols-3">
            {products.map((product, index) => (
              <ProductCard
                key={product.id}
                product={product}
                priority={index < 2}
              />
            ))}
          </div>
        )}
      </CatalogShell>
    </div>
  );
}

export default function ProductsPage(props: PageProps<"/products">) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
          <div className="h-16 w-72 animate-pulse rounded-xl bg-zinc-200/70 dark:bg-zinc-800/70" />
          <div className="flex gap-6">
            <div className="hidden h-96 w-64 animate-pulse rounded-2xl bg-zinc-200/70 lg:block dark:bg-zinc-800/70" />
            <div className="grid flex-1 grid-cols-2 gap-4 sm:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div
                  key={i}
                  className="h-80 animate-pulse rounded-2xl bg-zinc-200/70 dark:bg-zinc-800/70"
                />
              ))}
            </div>
          </div>
        </div>
      }
    >
      <CatalogContent searchParams={props.searchParams} />
    </Suspense>
  );
}
