import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { getHomepageData } from "@/lib/store-queries";
import { HeroBanner } from "@/components/store/HeroBanner";
import { ProductCard } from "@/components/store/ProductCard";
import { ProductVisual } from "@/components/store/ProductVisual";
import type { PublicProductCard } from "@/lib/store-types";

export const metadata: Metadata = {
  title: "Buynify — China-to-Bangladesh Tech & Pre-Book Store",
  description:
    "Shop in-stock and pre-book smartphones, speakers, TWS earbuds, smart watches, and Anker/Ugreen charging combos in Bangladesh with warranty tracking.",
  openGraph: {
    type: "website",
    siteName: "Buynify",
    title: "Buynify — China-to-Bangladesh Tech & Pre-Book Store",
    description:
      "In-stock & direct-from-China pre-book tech in Bangladesh with transparent ETAs, IMEI warranty tracking, and nationwide delivery.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Buynify — China-to-Bangladesh Tech & Pre-Book Store",
    description:
      "In-stock & direct-from-China pre-book tech in Bangladesh with transparent ETAs and warranty tracking.",
  },
};

function ProductStrip({
  id,
  eyebrow,
  title,
  subtitle,
  href,
  products,
}: {
  id: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  href: string;
  products: PublicProductCard[];
}) {
  if (products.length === 0) return null;

  return (
    <section aria-labelledby={id} className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            {eyebrow}
          </p>
          <h2
            id={id}
            className="mt-1 text-xl font-bold tracking-tight text-zinc-900 sm:text-2xl dark:text-zinc-100"
          >
            {title}
          </h2>
          <p className="mt-0.5 text-sm text-zinc-600 dark:text-zinc-400">{subtitle}</p>
        </div>

        <Link
          href={href}
          className="text-sm font-semibold text-zinc-900 underline decoration-zinc-300 underline-offset-4 transition hover:decoration-zinc-900 dark:text-zinc-100 dark:decoration-zinc-700 dark:hover:decoration-zinc-100"
        >
          View all &rarr;
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-3.5 sm:gap-4 lg:grid-cols-4">
        {products.slice(0, 4).map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>
    </section>
  );
}

const TRUST_PILLARS = [
  {
    title: "Authentic China Sourcing",
    description:
      "Factory-sealed units imported directly from vetted Shenzhen & official brand suppliers.",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} className="h-5 w-5" aria-hidden="true">
        <path d="M12 3 4.5 6.5v5.5c0 4.6 3.2 7.8 7.5 9 4.3-1.2 7.5-4.4 7.5-9V6.5L12 3Z" strokeLinejoin="round" />
        <path d="m9 12 2 2 4-4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    title: "Transparent Pre-Book ETA",
    description:
      "Clear air-cargo timelines (10–18 days) shown upfront on every pre-book listing.",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} className="h-5 w-5" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    title: "Nationwide BD Delivery",
    description:
      "Fast dispatch inside Dhaka and tracked courier delivery across all 64 districts.",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} className="h-5 w-5" aria-hidden="true">
        <path d="M3 6h11v11H3zM14 10h4l3 3v4h-7z" strokeLinejoin="round" />
        <circle cx="7.5" cy="17.5" r="2" />
        <circle cx="17.5" cy="17.5" r="2" />
      </svg>
    ),
  },
  {
    title: "IMEI & Warranty Support",
    description:
      "Unit-level serial tracking for eligible devices with documented Buynify warranty coverage.",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} className="h-5 w-5" aria-hidden="true">
        <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76Z" strokeLinejoin="round" />
      </svg>
    ),
  },
];

async function HomepageContent() {
  const {
    banners,
    categories,
    inStockProducts,
    preBookProducts,
    discountedProducts,
  } = await getHomepageData();

  return (
    <div className="mx-auto max-w-7xl space-y-12 px-4 py-6 sm:space-y-16 sm:px-6 sm:py-8">
      <HeroBanner
        banners={banners}
        inStockCount={inStockProducts.length}
        preBookCount={preBookProducts.length}
      />

      {/* Browse by Category */}
      <section aria-labelledby="categories-heading" className="space-y-5">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Shop Departments
            </p>
            <h2
              id="categories-heading"
              className="mt-1 text-xl font-bold tracking-tight text-zinc-900 sm:text-2xl dark:text-zinc-100"
            >
              Browse by Category
            </h2>
          </div>
          <Link
            href="/products"
            className="text-sm font-semibold text-zinc-900 underline decoration-zinc-300 underline-offset-4 transition hover:decoration-zinc-900 dark:text-zinc-100 dark:decoration-zinc-700 dark:hover:decoration-zinc-100"
          >
            All products &rarr;
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {categories.map((cat) => (
            <Link
              key={cat.id}
              href={`/products?category=${encodeURIComponent(cat.slug)}`}
              className="group flex flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white transition hover:border-zinc-400 hover:shadow-xs dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-600"
            >
              <ProductVisual
                src={cat.imageUrl}
                alt={cat.name}
                categorySlug={cat.slug}
                compact
                className="aspect-[4/3] w-full border-b border-zinc-100 dark:border-zinc-800"
                imgClassName="h-full w-full object-contain p-3 transition-transform duration-300 group-hover:scale-105"
              />
              <div className="p-3">
                <p className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  {cat.name}
                </p>
                <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                  {cat.productCount}{" "}
                  {cat.productCount === 1 ? "item" : "items"}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Curated Product Strips */}
      <ProductStrip
        id="in-stock-heading"
        eyebrow="Ready to Dispatch"
        title="In-Stock & Ready to Ship"
        subtitle="Available right now in Dhaka with quick courier handoff."
        href="/products?availability=IN_STOCK"
        products={inStockProducts}
      />

      <ProductStrip
        id="pre-book-heading"
        eyebrow="Incoming Air Cargo"
        title="Open for Pre-Book"
        subtitle="Reserve direct-from-China batches with transparent arrival estimates."
        href="/products?availability=PRE_BOOK"
        products={preBookProducts}
      />

      <ProductStrip
        id="offers-heading"
        eyebrow="Campaign Savings"
        title="Ongoing Offers & Discounted"
        subtitle="Current markdowns across phones, audio, smart watches, and charging combos."
        href="/products?deals=true"
        products={discountedProducts}
      />

      {/* Trust & Identity Strip */}
      <section
        aria-label="Why shop with Buynify"
        className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-xs sm:p-8 dark:border-zinc-800 dark:bg-zinc-900"
      >
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {TRUST_PILLARS.map((pillar) => (
            <div key={pillar.title} className="flex items-start gap-3.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-zinc-200 bg-zinc-50 text-zinc-900 dark:border-zinc-800 dark:bg-zinc-800/60 dark:text-zinc-100">
                {pillar.icon}
              </div>
              <div>
                <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  {pillar.title}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                  {pillar.description}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function HomepageSkeleton() {
  return (
    <div className="mx-auto max-w-7xl space-y-12 px-4 py-6 sm:px-6 sm:py-8">
      <div className="h-80 animate-pulse rounded-3xl bg-zinc-200/70 dark:bg-zinc-800/70" />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="h-36 animate-pulse rounded-2xl bg-zinc-200/70 dark:bg-zinc-800/70" />
        ))}
      </div>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-80 animate-pulse rounded-2xl bg-zinc-200/70 dark:bg-zinc-800/70" />
        ))}
      </div>
    </div>
  );
}

export default function StoreHomePage() {
  return (
    <Suspense fallback={<HomepageSkeleton />}>
      <HomepageContent />
    </Suspense>
  );
}
