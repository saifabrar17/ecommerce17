import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { getProductBySlug, getRelatedProducts } from "@/lib/store-queries";
import { ProductDetailClient } from "@/components/store/ProductDetailClient";
import { ProductCard } from "@/components/store/ProductCard";
import { RecentlyViewed } from "@/components/store/RecentlyViewed";
import {
  QuestionFormClient,
  ReviewFormClient,
} from "@/components/store/ProductCommunityClient";
import {
  formatBdtPrice,
  getEffectivePrice,
  getFulfillmentLabel,
  optimizeCloudinaryUrl,
} from "@/lib/store-utils";
import type { PublicSpecRow } from "@/lib/store-types";

export async function generateMetadata(
  props: PageProps<"/products/[slug]">
): Promise<Metadata> {
  const { slug } = await props.params;
  const product = await getProductBySlug(slug);

  if (!product) {
    return {
      title: "Product Not Found",
    };
  }

  const effectivePrice = getEffectivePrice(
    product.regularPrice,
    product.salePrice
  );
  const priceLabel = formatBdtPrice(effectivePrice);
  const statusLabel = getFulfillmentLabel(product.fulfillmentMode);
  const title = `${product.name} (${priceLabel})`;
  const descriptionParts = [
    `${product.brand.name} · ${statusLabel}`,
    product.preBookEtaText && product.fulfillmentMode === "PRE_BOOK"
      ? `ETA: ${product.preBookEtaText}`
      : null,
    product.keyFeatures.slice(0, 2).join(" · ") ||
      product.description.slice(0, 140),
  ].filter(Boolean);
  const description = descriptionParts.join(" — ");

  const primaryImage = product.media.find((m) => m.type === "IMAGE")?.url;
  const ogImages = primaryImage
    ? [{ url: optimizeCloudinaryUrl(primaryImage), alt: product.name }]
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

function groupSpecs(specs: PublicSpecRow[]): Array<[string, PublicSpecRow[]]> {
  const map = new Map<string, PublicSpecRow[]>();
  for (const row of specs) {
    const existing = map.get(row.group);
    if (existing) {
      existing.push(row);
    } else {
      map.set(row.group, [row]);
    }
  }
  return Array.from(map.entries());
}

function StarRow({ rating }: { rating: number }) {
  return (
    <span className="inline-flex items-center gap-0.5 text-sm" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <span
          key={n}
          className={n <= Math.round(rating) ? "text-amber-500" : "text-zinc-300"}
          aria-hidden="true"
        >
          &#9733;
        </span>
      ))}
    </span>
  );
}

async function ProductDetailContent({
  params,
}: {
  params: PageProps<"/products/[slug]">["params"];
}) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);

  if (!product) {
    notFound();
  }

  const [relatedProducts, session] = await Promise.all([
    getRelatedProducts(
      product.id,
      product.category.id,
      product.brand.id,
      4
    ),
    auth(),
  ]);

  const isAuthenticated = Boolean(session?.user?.id);
  let eligibleOrders: Array<{ orderId: string; orderNumber: string }> = [];

  if (session?.user?.id) {
    const deliveredOrders = await db.order.findMany({
      where: {
        userId: session.user.id,
        status: "DELIVERED",
        items: { some: { productId: product.id } },
        reviews: {
          none: {
            productId: product.id,
            userId: session.user.id,
          },
        },
      },
      orderBy: { createdAt: "desc" },
      select: { id: true, orderNumber: true },
    });
    eligibleOrders = deliveredOrders.map((o) => ({
      orderId: o.id,
      orderNumber: o.orderNumber,
    }));
  }

  const groupedSpecs = groupSpecs(product.specs);
  const primaryImageUrl =
    product.media.find((m) => m.type === "IMAGE")?.url ?? null;

  return (
    <div className="mx-auto max-w-7xl space-y-12 px-4 py-6 sm:px-6 sm:py-8">
      {/* Breadcrumbs */}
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
          <li>
            <Link
              href={`/products?category=${encodeURIComponent(product.category.slug)}`}
              className="hover:text-zinc-900 dark:hover:text-zinc-100"
            >
              {product.category.name}
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li className="truncate font-medium text-zinc-900 dark:text-zinc-100">{product.name}</li>
        </ol>
      </nav>

      {/* Above the Fold */}
      <ProductDetailClient product={product} />

      {/* Below the Fold: Detailed Info & Specifications */}
      <section
        aria-labelledby="specs-heading"
        className="grid gap-8 border-t border-zinc-200 pt-10 lg:grid-cols-12 dark:border-zinc-800"
      >
        <div className="space-y-4 lg:col-span-7">
          <h2
            id="specs-heading"
            className="text-xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100"
          >
            Specifications
          </h2>

          {groupedSpecs.length > 0 ? (
            <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
              <table className="w-full border-collapse text-sm">
                <caption className="sr-only">
                  Technical specifications for {product.name}
                </caption>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {groupedSpecs.map(([groupName, rows]) => (
                    <GroupRows
                      key={groupName}
                      groupName={groupName}
                      rows={rows}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="rounded-2xl border border-zinc-200 bg-white p-6 text-sm text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
              Detailed specifications are being updated for this listing.
            </div>
          )}
        </div>

        <div className="space-y-5 lg:col-span-5">
          <h2 className="text-xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
            Overview &amp; Details
          </h2>
          <div className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6 dark:border-zinc-800 dark:bg-zinc-900">
            <p className="whitespace-pre-line text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
              {product.description}
            </p>

            {(product.warrantyInfo || product.authenticityNote) && (
              <dl className="space-y-3 border-t border-zinc-100 pt-4 text-sm dark:border-zinc-800">
                {product.warrantyInfo && (
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                      Warranty Coverage
                    </dt>
                    <dd className="mt-0.5 text-zinc-800 dark:text-zinc-200">
                      {product.warrantyInfo}
                    </dd>
                  </div>
                )}
                {product.authenticityNote && (
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                      Sourcing &amp; Authenticity
                    </dt>
                    <dd className="mt-0.5 text-zinc-800 dark:text-zinc-200">
                      {product.authenticityNote}
                    </dd>
                  </div>
                )}
              </dl>
            )}
          </div>
        </div>
      </section>

      {/* Verified Reviews */}
      <section
        id="reviews"
        aria-labelledby="reviews-heading"
        className="space-y-5 border-t border-zinc-200 pt-10 dark:border-zinc-800"
      >
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2
              id="reviews-heading"
              className="text-xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100"
            >
              Verified Customer Reviews
            </h2>
            <p className="mt-0.5 text-sm text-zinc-600 dark:text-zinc-400">
              Reviews are strictly verified against delivered Buynify orders.
            </p>
          </div>
          <ReviewFormClient
            productId={product.id}
            productSlug={product.slug}
            isAuthenticated={isAuthenticated}
            eligibleOrders={eligibleOrders}
          />
        </div>

        {product.reviews.length > 0 ? (
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="rounded-2xl border border-zinc-200 bg-white p-5 lg:col-span-4 dark:border-zinc-800 dark:bg-zinc-900">
              <p className="font-mono text-4xl font-bold text-zinc-900 tabular-nums dark:text-zinc-100">
                {product.reviewSummary.average}
              </p>
              <div className="mt-1">
                <StarRow rating={product.reviewSummary.average} />
              </div>
              <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                Based on {product.reviewSummary.count} verified{" "}
                {product.reviewSummary.count === 1 ? "review" : "reviews"}
              </p>

              <div className="mt-4 space-y-1.5">
                {([5, 4, 3, 2, 1] as const).map((star) => {
                  const count = product.reviewSummary.distribution[star];
                  const pct =
                    product.reviewSummary.count > 0
                      ? Math.round((count / product.reviewSummary.count) * 100)
                      : 0;
                  return (
                    <div
                      key={star}
                      className="flex items-center gap-2 text-xs text-zinc-600 dark:text-zinc-400"
                    >
                      <span className="w-6 shrink-0 font-mono">{star}&#9733;</span>
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                        <div
                          className="h-full rounded-full bg-amber-500"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="w-6 shrink-0 text-right font-mono">
                        {count}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="space-y-3 lg:col-span-8">
              {product.reviews.map((review) => (
                <article
                  key={review.id}
                  className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <StarRow rating={review.rating} />
                      <span className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                        {review.authorName}
                      </span>
                      {review.verifiedPurchase && (
                        <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-300">
                          Verified Purchase
                        </span>
                      )}
                    </div>
                    <time
                      dateTime={review.createdAt}
                      className="text-xs text-zinc-400 dark:text-zinc-500"
                    >
                      {new Date(review.createdAt).toLocaleDateString("en-GB", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    </time>
                  </div>
                  <p className="mt-2.5 text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
                    {review.comment}
                  </p>
                </article>
              ))}
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-6 text-center dark:border-zinc-700 dark:bg-zinc-900">
            <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              No verified reviews yet
            </p>
            <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
              Verified reviews can be submitted by signed-in customers after
              their order is delivered.
            </p>
          </div>
        )}
      </section>

      {/* Questions & Answers */}
      <section
        id="qa"
        aria-labelledby="qa-heading"
        className="space-y-5 border-t border-zinc-200 pt-10 dark:border-zinc-800"
      >
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2
              id="qa-heading"
              className="text-xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100"
            >
              Questions &amp; Answers
            </h2>
            <p className="mt-0.5 text-sm text-zinc-600 dark:text-zinc-400">
              Ask about warranty, charger plug type, ROM/region, or pre-book ETA.
            </p>
          </div>
          <QuestionFormClient
            productId={product.id}
            productSlug={product.slug}
            isAuthenticated={isAuthenticated}
          />
        </div>

        {product.questions.length > 0 ? (
          <div className="space-y-3">
            {product.questions.map((qa) => (
              <article
                key={qa.id}
                className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900"
              >
                <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  Q: {qa.question}
                </p>
                <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                  Asked by {qa.authorName}
                </p>
                {qa.answer && (
                  <div className="mt-3 rounded-xl border border-zinc-100 bg-zinc-50 p-3.5 text-sm text-zinc-700 dark:border-zinc-800 dark:bg-zinc-800/60 dark:text-zinc-300">
                    <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                      Buynify Answer:
                    </span>{" "}
                    {qa.answer}
                  </div>
                )}
              </article>
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-6 text-center dark:border-zinc-700 dark:bg-zinc-900">
            <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              No public questions answered yet
            </p>
            <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
              Sign in above to ask our team a question about this product.
            </p>
          </div>
        )}
      </section>

      {/* Related Products */}
      {relatedProducts.length > 0 && (
        <section
          aria-labelledby="related-heading"
          className="space-y-5 border-t border-zinc-200 pt-10 dark:border-zinc-800"
        >
          <div className="flex items-end justify-between gap-2">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Keep Browsing
              </p>
              <h2
                id="related-heading"
                className="mt-0.5 text-xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100"
              >
                Related Products
              </h2>
            </div>
            <Link
              href={`/products?category=${encodeURIComponent(product.category.slug)}`}
              className="text-sm font-semibold text-zinc-900 underline decoration-zinc-300 underline-offset-4 hover:decoration-zinc-900 dark:text-zinc-100 dark:decoration-zinc-700 dark:hover:decoration-zinc-100"
            >
              More in {product.category.name} &rarr;
            </Link>
          </div>

          <div className="grid grid-cols-2 gap-3.5 sm:gap-4 lg:grid-cols-4">
            {relatedProducts.map((related) => (
              <ProductCard key={related.id} product={related} />
            ))}
          </div>
        </section>
      )}

      {/* Recently Viewed */}
      <RecentlyViewed
        currentProduct={{
          id: product.id,
          slug: product.slug,
          name: product.name,
          brandName: product.brand.name,
          categorySlug: product.category.slug,
          regularPrice: product.regularPrice,
          salePrice: product.salePrice,
          fulfillmentMode: product.fulfillmentMode,
          imageUrl: primaryImageUrl,
        }}
      />
    </div>
  );
}

function GroupRows({
  groupName,
  rows,
}: {
  groupName: string;
  rows: PublicSpecRow[];
}) {
  return (
    <>
      <tr className="bg-zinc-50 dark:bg-zinc-800/60">
        <th
          scope="colgroup"
          colSpan={2}
          className="px-4 py-2 text-left text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400"
        >
          {groupName}
        </th>
      </tr>
      {rows.map((row) => (
        <tr key={row.templateId} className="bg-white dark:bg-zinc-900">
          <th
            scope="row"
            className="w-2/5 px-4 py-3 text-left text-xs font-medium text-zinc-600 sm:text-sm dark:text-zinc-400"
          >
            {row.keyName}
          </th>
          <td className="px-4 py-3 text-xs font-medium text-zinc-900 sm:text-sm dark:text-zinc-100">
            {row.value}
          </td>
        </tr>
      ))}
    </>
  );
}

export default function ProductDetailPage(props: PageProps<"/products/[slug]">) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6">
          <div className="h-4 w-56 animate-pulse rounded bg-zinc-200/70 dark:bg-zinc-800/70" />
          <div className="grid gap-8 lg:grid-cols-12">
            <div className="aspect-square animate-pulse rounded-3xl bg-zinc-200/70 lg:col-span-6 dark:bg-zinc-800/70" />
            <div className="space-y-4 lg:col-span-6">
              <div className="h-6 w-28 animate-pulse rounded-full bg-zinc-200/70 dark:bg-zinc-800/70" />
              <div className="h-10 w-3/4 animate-pulse rounded-lg bg-zinc-200/70 dark:bg-zinc-800/70" />
              <div className="h-24 animate-pulse rounded-2xl bg-zinc-200/70 dark:bg-zinc-800/70" />
              <div className="h-32 animate-pulse rounded-2xl bg-zinc-200/70 dark:bg-zinc-800/70" />
            </div>
          </div>
        </div>
      }
    >
      <ProductDetailContent params={props.params} />
    </Suspense>
  );
}
