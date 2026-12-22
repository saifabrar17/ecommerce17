import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatBdtPrice, getEffectivePrice } from "@/lib/store-utils";
import {
  IN_STOCK_PIPELINE_ORDER,
  ORDER_STATUS_CLASSES,
  ORDER_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
  PRE_BOOK_PIPELINE_ORDER,
} from "@/lib/order-utils";
import { ReorderButton } from "@/components/account/ReorderButton";

export const metadata: Metadata = {
  title: "Order Details",
};

async function OrderDetailContent({
  params,
}: {
  params: Promise<{ orderNumber: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login?callbackUrl=/account/orders");
  }

  const { orderNumber } = await params;
  const decodedOrderNumber = decodeURIComponent(orderNumber);

  // Strictly scoped to session.user.id
  const order = await db.order.findFirst({
    where: {
      orderNumber: decodedOrderNumber,
      userId: session.user.id,
    },
    select: {
      id: true,
      orderNumber: true,
      customerName: true,
      customerPhone: true,
      division: true,
      district: true,
      address: true,
      note: true,
      orderType: true,
      status: true,
      paymentStatus: true,
      paymentMethod: true,
      subtotal: true,
      deliveryFee: true,
      discountTotal: true,
      grandTotal: true,
      paidAmount: true,
      createdAt: true,
      updatedAt: true,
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
          inventoryUnits: {
            select: {
              id: true,
              imeiOrSerial: true,
              warrantyEndsAt: true,
            },
          },
        },
      },
    },
  });

  if (!order) {
    notFound();
  }

  const pipeline =
    order.orderType === "IN_STOCK"
      ? IN_STOCK_PIPELINE_ORDER
      : PRE_BOOK_PIPELINE_ORDER;
  const activeStepIndex = pipeline.indexOf(order.status);

  const reorderItems = order.items.map((item) => {
    const effectiveMode =
      item.product.fulfillmentMode === "PRE_BOOK" ? "PRE_BOOK" : "IN_STOCK";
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
      maxStockQty: effectiveMode === "IN_STOCK" ? item.variant.stockQty : null,
      quantity: item.quantity,
      available,
    };
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/account/orders"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
        >
          &larr; Back to My Orders
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href={`/api/orders/${encodeURIComponent(order.orderNumber)}/invoice`}
            className="rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-800 transition hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            Download Invoice
          </a>
          <ReorderButton items={reorderItems} label="Reorder All Items" />
        </div>
      </div>

      <section className="space-y-6 rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6 dark:border-zinc-800 dark:bg-zinc-900">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-zinc-100 pb-4 dark:border-zinc-800">
          <div>
            <p className="font-mono text-xl font-bold text-zinc-900 dark:text-zinc-100">
              {order.orderNumber}
            </p>
            <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
              Placed on{" "}
              {new Date(order.createdAt).toLocaleDateString("en-GB", {
                day: "numeric",
                month: "short",
                year: "numeric",
              })}{" "}
              &middot;{" "}
              {order.orderType === "MIXED"
                ? "Mixed Order"
                : order.orderType === "PRE_BOOK"
                  ? "Pre-Book Order"
                  : "In-Stock Order"}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`rounded-full border px-3 py-1 text-xs font-semibold ${ORDER_STATUS_CLASSES[order.status]}`}
            >
              {ORDER_STATUS_LABELS[order.status]}
            </span>
            <span className="rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-xs font-medium text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
              {PAYMENT_STATUS_LABELS[order.paymentStatus]}
            </span>
          </div>
        </div>

        {/* Status Timeline */}
        {order.status !== "CANCELLED" && order.status !== "RETURNED" ? (
          <div className="space-y-2.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              {order.orderType === "IN_STOCK"
                ? "Fulfillment Timeline"
                : "Pre-Book & Fulfillment Timeline"}
            </p>
            <ol className="flex flex-wrap gap-2">
              {pipeline.map((step, idx) => {
                const completed = activeStepIndex >= idx;
                const isCurrent = order.status === step;
                return (
                  <li
                    key={step}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                      isCurrent
                        ? "border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900"
                        : completed
                          ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-300"
                          : "border-zinc-200 bg-zinc-50 text-zinc-400 dark:border-zinc-800 dark:bg-zinc-800/50 dark:text-zinc-500"
                    }`}
                  >
                    {idx + 1}. {ORDER_STATUS_LABELS[step]}
                  </li>
                );
              })}
            </ol>
          </div>
        ) : (
          <div className="rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-sm text-zinc-700 dark:border-zinc-800 dark:bg-zinc-800/50 dark:text-zinc-300">
            This order is currently marked as{" "}
            <strong>{ORDER_STATUS_LABELS[order.status]}</strong>.
          </div>
        )}

        {/* Items */}
        <div className="space-y-2.5">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Items ({order.items.reduce((sum, i) => sum + i.quantity, 0)})
          </h2>
          <div className="space-y-2.5">
            {order.items.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-zinc-100 bg-zinc-50 px-4 py-3.5 text-sm dark:border-zinc-800 dark:bg-zinc-800/50"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <Link
                    href={`/products/${item.product.slug}`}
                    className="break-words font-semibold text-zinc-900 hover:underline dark:text-zinc-100"
                  >
                    {item.productTitle}
                  </Link>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400">
                    {item.variantLabel} &middot; SKU:{" "}
                    <span className="font-mono">{item.sku}</span> &middot; Qty{" "}
                    {item.quantity} &middot;{" "}
                    <span
                      className={
                        item.itemFulfillmentMode === "PRE_BOOK"
                          ? "font-medium text-amber-700 dark:text-amber-400"
                          : "font-medium text-emerald-700 dark:text-emerald-400"
                      }
                    >
                      {item.itemFulfillmentMode === "PRE_BOOK"
                        ? "Pre-Book"
                        : "In-Stock"}
                    </span>
                  </p>
                  {item.inventoryUnits.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {item.inventoryUnits.map((unit) => (
                        <span
                          key={unit.id}
                          className="rounded border border-zinc-200 bg-white px-2 py-0.5 font-mono text-[11px] text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
                        >
                          IMEI/SN: {unit.imeiOrSerial}
                        </span>
                      ))}
                    </div>
                  )}
                  {order.status === "DELIVERED" && (
                    <div className="pt-1">
                      <Link
                        href={`/products/${item.product.slug}#reviews`}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline dark:text-emerald-400"
                      >
                        Write Review &rarr;
                      </Link>
                    </div>
                  )}
                </div>
                <div className="shrink-0 text-right">
                  <p className="font-mono font-semibold text-zinc-900 tabular-nums dark:text-zinc-100">
                    {formatBdtPrice(item.unitPriceBdt * item.quantity)}
                  </p>
                  <p className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                    {formatBdtPrice(item.unitPriceBdt)} each
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Shipping + Summary */}
        <div className="grid gap-6 border-t border-zinc-100 pt-5 text-sm sm:grid-cols-2 dark:border-zinc-800">
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Delivery Address
            </p>
            <p className="font-medium text-zinc-900 dark:text-zinc-100">
              {order.customerName}
            </p>
            <p className="font-mono text-xs text-zinc-600 dark:text-zinc-400">
              {order.customerPhone}
            </p>
            <p className="break-words text-zinc-700 dark:text-zinc-300">
              {order.address}
            </p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              {order.district}, {order.division}
            </p>
            {order.note && (
              <p className="pt-2 text-xs text-zinc-500 dark:text-zinc-400">
                <strong className="text-zinc-700 dark:text-zinc-300">Note:</strong>{" "}
                {order.note}
              </p>
            )}
          </div>

          <dl className="space-y-2 text-sm">
            <div className="flex justify-between text-zinc-600 dark:text-zinc-400">
              <dt>Subtotal</dt>
              <dd className="font-mono text-zinc-900 dark:text-zinc-100">
                {formatBdtPrice(order.subtotal)}
              </dd>
            </div>
            <div className="flex justify-between text-zinc-600 dark:text-zinc-400">
              <dt>Delivery Fee</dt>
              <dd className="font-mono text-zinc-900 dark:text-zinc-100">
                {formatBdtPrice(order.deliveryFee)}
              </dd>
            </div>
            {order.discountTotal > 0 && (
              <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
                <dt>Discount</dt>
                <dd className="font-mono">
                  &minus;{formatBdtPrice(order.discountTotal)}
                </dd>
              </div>
            )}
            <div className="flex justify-between border-t border-zinc-200 pt-2 text-base font-bold text-zinc-900 dark:border-zinc-700 dark:text-zinc-100">
              <dt>Grand Total</dt>
              <dd className="font-mono">{formatBdtPrice(order.grandTotal)}</dd>
            </div>
            <div className="flex justify-between text-xs text-zinc-500 dark:text-zinc-400">
              <dt>Paid Amount</dt>
              <dd className="font-mono">{formatBdtPrice(order.paidAmount)}</dd>
            </div>
          </dl>
        </div>
      </section>
    </div>
  );
}

export default function AccountOrderDetailPage({
  params,
}: {
  params: Promise<{ orderNumber: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="h-80 animate-pulse rounded-2xl bg-zinc-200/70 dark:bg-zinc-800/70" />
      }
    >
      <OrderDetailContent params={params} />
    </Suspense>
  );
}
