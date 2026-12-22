import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import {
  getActiveCategories,
  getCompareProductsData,
} from "@/lib/store-queries";
import { CompareViewClient } from "@/components/store/CompareViewClient";

import { optimizeCloudinaryUrl } from "@/lib/store-utils";

export async function generateMetadata(
  props: PageProps<"/compare">
): Promise<Metadata> {
  const sp = await props.searchParams;
  const ids = parseIdsParam(sp.ids);

  if (ids.length === 0) {
    const description =
      "Compare specs, prices, warranty coverage, and stock status side-by-side for products in the same category on Buynify.";
    return {
      title: "Compare Products",
      description,
      openGraph: {
        type: "website",
        siteName: "Buynify",
        title: "Compare Products | Buynify",
        description,
      },
      twitter: {
        card: "summary",
        title: "Compare Products | Buynify",
        description,
      },
    };
  }

  const compareData = await getCompareProductsData(ids);
  if (compareData.products.length === 0) {
    return { title: "Compare Products" };
  }

  const names = compareData.products.map((p) => p.name).join(" vs ");
  const title = `Compare: ${names}`;
  const description = `Side-by-side specs, BDT prices, warranty, and stock status comparison${compareData.primaryCategory ? ` for ${compareData.primaryCategory.name}` : ""} on Buynify.`;
  const firstImage = compareData.products.find((p) => p.primaryImageUrl)?.primaryImageUrl;
  const ogImages = firstImage
    ? [{ url: optimizeCloudinaryUrl(firstImage), alt: names }]
    : undefined;

  return {
    title,
    description,
    openGraph: {
      type: "website",
      siteName: "Buynify",
      title: `${title} | Buynify`,
      description,
      images: ogImages,
    },
    twitter: {
      card: ogImages ? "summary_large_image" : "summary",
      title: `${title} | Buynify`,
      description,
      images: ogImages?.map((img) => img.url),
    },
  };
}

function parseIdsParam(raw: string | string[] | undefined): string[] {
  if (!raw) return [];
  const joined = Array.isArray(raw) ? raw.join(",") : raw;
  return joined
    .split(",")
    .map((s) => decodeURIComponent(s).trim())
    .filter(Boolean);
}

async function CompareContent({
  searchParams,
}: {
  searchParams: PageProps<"/compare">["searchParams"];
}) {
  const sp = await searchParams;
  const ids = parseIdsParam(sp.ids);

  const [categories, compareData] = await Promise.all([
    getActiveCategories(),
    getCompareProductsData(ids),
  ]);

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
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
          <li aria-hidden="true">/</li>
          <li className="font-medium text-zinc-900 dark:text-zinc-100">Compare</li>
        </ol>
      </nav>

      <CompareViewClient
        products={compareData.products}
        templates={compareData.templates}
        categoryMismatch={compareData.categoryMismatch}
        primaryCategory={compareData.primaryCategory}
        categories={categories}
        hasUrlIds={ids.length > 0}
      />
    </div>
  );
}

export default function ComparePage(props: PageProps<"/compare">) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
          <div className="h-12 w-64 animate-pulse rounded-xl bg-zinc-200/70 dark:bg-zinc-800/70" />
          <div className="h-96 animate-pulse rounded-2xl bg-zinc-200/70 dark:bg-zinc-800/70" />
        </div>
      }
    >
      <CompareContent searchParams={props.searchParams} />
    </Suspense>
  );
}
