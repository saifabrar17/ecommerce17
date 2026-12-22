import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { Prisma } from "@prisma/client";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatBdtPrice, getEffectivePrice } from "@/lib/store-utils";
import {
  ORDER_STATUS_CLASSES,
  ORDER_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
} from "@/lib/order-utils";
import { ReorderButton } from "@/components/account/ReorderButton";

export const metadata: Metadata = {
  title: "My Orders",
};

const FILTERS = [
  { key: "all", label: "All" },
  { key: "in_stock", label: "In-Stock" },
  { key: "pre_book", label: "Pre-Book" },
  { key: "delivered", label: "Delivered" },
  { key: "cancelled", label: "Cancelled" },
] as const;

type FilterKey = (typeof FILTERS)[number]["key"];

function normalizeFilter(raw?: string): FilterKey {
  if (
    raw === "in_stock" ||
    raw === "pre_book" ||
    raw === "delivered" ||
    raw === "cancelled"
  ) {
    return raw;
  }
  return "all";
}

async function OrdersListContent({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login?callbackUrl=/account/orders");
  }

  const sp = await searchParams;
  const activeFilter = normalizeFilter(sp.filter);

  const where: Prisma.OrderWhereInput = {
    userId: session.user.id,
  };

  if (activeFilter === "in_stock") {
    where.orderType = "IN_STOCK";
  } else if (activeFilter === "pre_book") {
    where.orderType = { in: ["PRE_BOOK", "MIXED"] };
  } else if (activeFilter === "delivered") {
    where.status = "DELIVERED";
  } else if (activeFilter === "cancelled") {
    where.status = "CANCELLED";
  }

  const orders = await db.order.findMany({
    where,
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      orderNumber: true,
      orderType: true,
      status: true,
      paymentStatus: true,
      grandTotal: true,
      createdAt: true,
      items: {
        select: {
          id: true,
          productId: true,
          variantId: true,
          productTitle: true,
          variantLabel: true,
          sku: true,
          quantity: true,
          unitPriceBdt: true,
          itemFulfillmentMode: true,
          product: {
            select: {
              slug: true,
              name: true,
              regularPrice: true,
              salePrice: true,
              fulfillmentMode: true,
              preBookEtaText: true,
              isPublished: true,
              brand: { select: { name: true } },
              category: { select: { slug: true } },
              media: {
                where: { isPrimary: true },
                take: 1,
                select: { url: true },
              },
            },
          },
          variant: {
            select: {
              priceOverride: true,
              stockQty: true,
            },
          },
        },
      },
    },
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold text-zinc-900 dark:text-zinc-100">
          My Orders
        </h2>
        <Link
          href="/products"
          className="rounded-xl bg-zinc-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
        >
          Shop More
        </Link>
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {FILTERS.map((f) => {
          const isSelected = activeFilter === f.key;
          const href =
            f.key === "all"
              ? "/account/orders"
              : `/account/orders?filter=${f.key}`;
          return (
            <Link
              key={f.key}
              href={href}
              aria-current={isSelected ? "page" : undefined}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                isSelected
                  ? "border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900"
                  : "border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
              }`}
            >
              {f.label}
            </Link>
          );
        })}
      </div>

      {orders.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-300 bg-white px-6 py-14 text-center dark:border-zinc-700 dark:bg-zinc-900">
          <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            No orders found
          </p>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            {activeFilter === "all"
              ? "Once you place an order while signed in, it will appear here."
              : "No orders match the selected filter."}
          </p>
          {activeFilter !== "all" ? (
            <Link
              href="/account/orders"
              className="mt-4 inline-block text-xs font-semibold text-zinc-900 underline underline-offset-4 dark:text-zinc-100"
            >
              Show all orders
            </Link>
          ) : (
            <Link
              href="/track"
              className="mt-4 inline-block text-xs font-semibold text-zinc-900 underline underline-offset-4 dark:text-zinc-100"
            >
              Track a guest order instead &rarr;
            </Link>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => {
            const reorderItems = order.items.map((item) => {
              const effectiveMode =
                item.product.fulfillmentMode === "PRE_BOOK"
                  ? "PRE_BOOK"
                  : "IN_STOCK";
              const available =
                item.product.isPublished &&
                item.product.fulfillmentMode !== "OUT_OF_STOCK" &&
                (effectiveMode === "PRE_BOOK" || item.variant.stockQty > 0);
              return {
                productId: item.productId,
                variantId: item.variantId,
                slug: item.product.slug,
                name: item.productTitle,
                brandName: item.product.brand.name,
                categorySlug: item.product.category.slug,
                variantLabel: item.variantLabel,
                sku: item.sku,
                unitPriceBdt: getEffectivePrice(
                  item.product.regularPrice,
                  item.product.salePrice,
                  item.variant.priceOverride
                ),
                imageUrl: item.product.media[0]?.url ?? null,
                itemFulfillmentMode: effectiveMode as "IN_STOCK" | "PRE_BOOK",
                preBookEtaText: item.product.preBookEtaText,
                maxStockQty:
                  effectiveMode === "IN_STOCK" ? item.variant.stockQty : null,
                quantity: item.quantity,
                available,
              };
            });

            return (
              <article
                key={order.id}
                className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900"
              >
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-zinc-100 pb-3 dark:border-zinc-800">
                  <div>
                    <Link
                      href={`/account/orders/${encodeURIComponent(order.orderNumber)}`}
                      className="font-mono text-base font-bold text-zinc-900 hover:underline dark:text-zinc-100"
                    >
                      {order.orderNumber}
                    </Link>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      {new Date(order.createdAt).toLocaleDateString("en-GB", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}{" "}
                      &middot;{" "}
                      {order.orderType === "MIXED"
                        ? "Mixed"
                        : order.orderType === "PRE_BOOK"
                          ? "Pre-Book"
                          : "In-Stock"}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${ORDER_STATUS_CLASSES[order.status]}`}
                    >
                      {ORDER_STATUS_LABELS[order.status]}
                    </span>
                    <span className="rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-0.5 text-xs font-medium text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                      {PAYMENT_STATUS_LABELS[order.paymentStatus]}
                    </span>
                  </div>
                </div>

                <div className="mt-3 space-y-2">
                  {order.items.map((item) => (
                    <div
                      key={item.id}
                      className="flex min-w-0 flex-wrap items-center justify-between gap-2 text-sm"
                    >
                      <div className="min-w-0 flex-1 break-words">
                        <Link
                          href={`/products/${item.product.slug}`}
                          className="font-medium text-zinc-900 hover:underline dark:text-zinc-100"
                        >
                          {item.productTitle}
                        </Link>
                        <span className="ml-2 text-xs text-zinc-500 dark:text-zinc-400">
                          {item.variantLabel} &middot; x{item.quantity}
                        </span>
                      </div>
                      <div className="flex items-center gap-3">
                        {order.status === "DELIVERED" && (
                          <Link
                            href={`/products/${item.product.slug}#reviews`}
                            className="text-xs font-semibold text-emerald-700 hover:underline dark:text-emerald-400"
                          >
                            Write Review
                          </Link>
                        )}
                        <span className="font-mono text-sm font-semibold text-zinc-900 tabular-nums dark:text-zinc-100">
                          {formatBdtPrice(item.unitPriceBdt * item.quantity)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 pt-3 dark:border-zinc-800">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/account/orders/${encodeURIComponent(order.orderNumber)}`}
                      className="rounded-lg bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
                    >
                      View Details
                    </Link>
                    <a
                      href={`/api/orders/${encodeURIComponent(order.orderNumber)}/invoice`}
                      className="rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-800 transition hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                    >
                      Download Invoice
                    </a>
                    <ReorderButton items={reorderItems} />
                  </div>
                  <span className="font-mono text-sm font-bold text-zinc-900 tabular-nums dark:text-zinc-100">
                    Total: {formatBdtPrice(order.grandTotal)}
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function AccountOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="h-64 animate-pulse rounded-2xl bg-zinc-200/70 dark:bg-zinc-800/70" />
      }
    >
      <OrdersListContent searchParams={searchParams} />
    </Suspense>
  );
}
