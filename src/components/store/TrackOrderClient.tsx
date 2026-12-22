"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { ItemFulfillmentMode, OrderStatus, OrderType, PaymentStatus } from "@prisma/client";
import { formatBdtPrice } from "@/lib/store-utils";
import {
  IN_STOCK_PIPELINE_ORDER,
  ORDER_STATUS_CLASSES,
  ORDER_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
  PRE_BOOK_PIPELINE_ORDER,
} from "@/lib/order-utils";

interface TrackedOrder {
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  division: string;
  district: string;
  address: string;
  orderType: OrderType;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  subtotal: number;
  deliveryFee: number;
  discountTotal: number;
  grandTotal: number;
  createdAt: string;
  updatedAt: string;
  items: Array<{
    id: string;
    productTitle: string;
    variantLabel: string;
    sku: string;
    quantity: number;
    unitPriceBdt: number;
    itemFulfillmentMode: ItemFulfillmentMode;
    product: { slug: string };
  }>;
}

export function TrackOrderClient({
  initialOrderNumber,
  initialPhone,
}: {
  initialOrderNumber?: string;
  initialPhone?: string;
}) {
  const [orderNumber, setOrderNumber] = useState(initialOrderNumber ?? "");
  const [phone, setPhone] = useState(initialPhone ?? "");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [order, setOrder] = useState<TrackedOrder | null>(null);

  async function lookup(num: string, ph: string) {
    if (!num.trim() || !ph.trim()) return;
    setLoading(true);
    setErrorMsg(null);
    setOrder(null);
    try {
      const res = await fetch(
        `/api/orders/track?orderNumber=${encodeURIComponent(num.trim())}&phone=${encodeURIComponent(ph.trim())}`
      );
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Order not found.");
        return;
      }
      setOrder(data.order);
    } catch {
      setErrorMsg("Unable to fetch order status right now.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!initialOrderNumber || !initialPhone) return;
    const timer = setTimeout(() => {
      void lookup(initialOrderNumber, initialPhone);
    }, 0);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    void lookup(orderNumber, phone);
  }

  const pipeline =
    order?.orderType === "IN_STOCK"
      ? IN_STOCK_PIPELINE_ORDER
      : PRE_BOOK_PIPELINE_ORDER;
  const activeStepIndex = order ? pipeline.indexOf(order.status) : -1;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="text-center">
        <h1 className="text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl dark:text-zinc-100">
          Track Your Order
        </h1>
        <p className="mt-1.5 text-sm text-zinc-600 dark:text-zinc-400">
          Enter your Order Number and phone number to see live status and
          pre-book progress.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="grid min-w-0 gap-3 rounded-2xl border border-zinc-200 bg-white p-4 sm:grid-cols-12 sm:p-5 dark:border-zinc-800 dark:bg-zinc-900"
      >
        <input
          type="text"
          required
          value={orderNumber}
          onChange={(e) => setOrderNumber(e.target.value)}
          placeholder="Order Number (e.g., BNF-2612-0042)"
          className="w-full min-w-0 rounded-xl border border-zinc-300 px-3.5 py-2.5 font-mono text-sm uppercase outline-none focus:border-zinc-900 sm:col-span-5 dark:border-zinc-700 dark:focus:border-zinc-400"
        />
        <input
          type="tel"
          required
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="Phone (01XXXXXXXXX)"
          className="w-full min-w-0 rounded-xl border border-zinc-300 px-3.5 py-2.5 font-mono text-sm outline-none focus:border-zinc-900 sm:col-span-4 dark:border-zinc-700 dark:focus:border-zinc-400"
        />
        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-xl bg-zinc-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-zinc-800 disabled:opacity-60 sm:col-span-3 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
        >
          {loading ? "Checking..." : "Track Order"}
        </button>
      </form>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-800/60 dark:bg-red-950/50 dark:text-red-300"
        >
          {errorMsg}
        </div>
      )}

      {order && (
        <div className="space-y-6 rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-zinc-100 pb-4 dark:border-zinc-800">
            <div>
              <p className="font-mono text-lg font-bold text-zinc-900 dark:text-zinc-100">
                {order.orderNumber}
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Placed on{" "}
                {new Date(order.createdAt).toLocaleDateString("en-GB", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                })}{" "}
                &middot; {order.customerName}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`rounded-full border px-3 py-1 text-xs font-semibold ${ORDER_STATUS_CLASSES[order.status]}`}
              >
                {ORDER_STATUS_LABELS[order.status]}
              </span>
              <span className="rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-xs font-medium text-zinc-700 dark:border-zinc-800 dark:bg-zinc-800/60 dark:text-zinc-300">
                {PAYMENT_STATUS_LABELS[order.paymentStatus]}
              </span>
              <a
                href={`/api/orders/${encodeURIComponent(order.orderNumber)}/invoice?phone=${encodeURIComponent(order.customerPhone)}`}
                className="rounded-full bg-zinc-900 px-3 py-1 text-xs font-semibold text-white transition hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
              >
                Download Invoice (PDF)
              </a>
            </div>
          </div>

          {order.status !== "CANCELLED" && order.status !== "RETURNED" && (
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                {order.orderType === "IN_STOCK"
                  ? "Fulfillment Progress"
                  : "Pre-Book / Fulfillment Progress"}
              </p>
              <div className="flex flex-wrap gap-2">
                {pipeline.map((step, idx) => {
                  const completed = activeStepIndex >= idx;
                  const isCurrent = order.status === step;
                  return (
                    <span
                      key={step}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-medium ${
                        isCurrent
                          ? "border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900"
                          : completed
                            ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-300"
                            : "border-zinc-200 bg-zinc-50 text-zinc-400 dark:border-zinc-800 dark:bg-zinc-800/60 dark:text-zinc-500"
                      }`}
                    >
                      {ORDER_STATUS_LABELS[step]}
                    </span>
                  );
                })}
              </div>
            </div>
          )}

          <div className="space-y-2.5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Items
            </h2>
            {order.items.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-zinc-100 bg-zinc-50 px-4 py-3 text-sm dark:border-zinc-800 dark:bg-zinc-800/60"
              >
                <div className="min-w-0 flex-1">
                  <Link
                    href={`/products/${item.product.slug}`}
                    className="break-words font-semibold text-zinc-900 hover:underline dark:text-zinc-100"
                  >
                    {item.productTitle}
                  </Link>
                  <p className="break-words text-xs text-zinc-600 dark:text-zinc-400">
                    {item.variantLabel} &middot; Qty {item.quantity} &middot;{" "}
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
                </div>
                <span className="shrink-0 font-mono font-semibold text-zinc-900 dark:text-zinc-100">
                  {formatBdtPrice(item.unitPriceBdt * item.quantity)}
                </span>
              </div>
            ))}
          </div>

          <div className="grid min-w-0 gap-4 border-t border-zinc-100 pt-4 text-sm sm:grid-cols-2 dark:border-zinc-800">
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Delivery Address
              </p>
              <p className="mt-1 break-words text-zinc-800 dark:text-zinc-200">{order.address}</p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {order.district}, {order.division}
              </p>
            </div>
            <dl className="space-y-1 text-right">
              <div className="flex justify-between text-zinc-600 dark:text-zinc-400">
                <dt>Subtotal</dt>
                <dd className="font-mono">{formatBdtPrice(order.subtotal)}</dd>
              </div>
              <div className="flex justify-between text-zinc-600 dark:text-zinc-400">
                <dt>Delivery Fee</dt>
                <dd className="font-mono">{formatBdtPrice(order.deliveryFee)}</dd>
              </div>
              {order.discountTotal > 0 && (
                <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
                  <dt>Discount</dt>
                  <dd className="font-mono">
                    &minus;{formatBdtPrice(order.discountTotal)}
                  </dd>
                </div>
              )}
              <div className="flex justify-between border-t border-zinc-100 pt-1 font-bold text-zinc-900 dark:border-zinc-800 dark:text-zinc-100">
                <dt>Grand Total</dt>
                <dd className="font-mono">{formatBdtPrice(order.grandTotal)}</dd>
              </div>
            </dl>
          </div>
        </div>
      )}
    </div>
  );
}
