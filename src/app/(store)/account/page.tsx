import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatBdtPrice } from "@/lib/store-utils";
import {
  ORDER_STATUS_CLASSES,
  ORDER_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
} from "@/lib/order-utils";

export const metadata: Metadata = {
  title: "My Account & Orders",
};

async function AccountOrdersContent() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login?callbackUrl=/account");
  }

  const orders = await db.order.findMany({
    where: { userId: session.user.id },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      orderNumber: true,
      orderType: true,
      status: true,
      paymentStatus: true,
      customerPhone: true,
      grandTotal: true,
      createdAt: true,
      items: {
        select: {
          id: true,
          productTitle: true,
          variantLabel: true,
          quantity: true,
          unitPriceBdt: true,
          itemFulfillmentMode: true,
          product: { select: { slug: true } },
        },
      },
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl">
            My Orders
          </h1>
          <p className="mt-1 break-words text-sm text-zinc-600">
            Signed in as <strong className="break-all text-zinc-900">{session.user.email}</strong>
          </p>
        </div>
        <Link
          href="/products"
          className="rounded-xl bg-zinc-900 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800"
        >
          Shop More
        </Link>
      </div>

      {orders.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-zinc-300 bg-white px-6 py-14 text-center">
          <p className="text-base font-semibold text-zinc-900">No orders yet</p>
          <p className="mt-1 text-sm text-zinc-600">
            Once you place an order while signed in, it will appear here with
            live tracking and verified review access.
          </p>
          <Link
            href="/track"
            className="mt-4 inline-block text-sm font-semibold text-zinc-900 underline underline-offset-4"
          >
            Track a guest order instead &rarr;
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => (
            <article
              key={order.id}
              className="rounded-2xl border border-zinc-200 bg-white p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-zinc-100 pb-3">
                <div>
                  <p className="font-mono text-base font-bold text-zinc-900">
                    {order.orderNumber}
                  </p>
                  <p className="text-xs text-zinc-500">
                    {new Date(order.createdAt).toLocaleDateString("en-GB", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${ORDER_STATUS_CLASSES[order.status]}`}
                  >
                    {ORDER_STATUS_LABELS[order.status]}
                  </span>
                  <span className="rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-0.5 text-xs font-medium text-zinc-700">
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
                        className="font-medium text-zinc-900 hover:underline"
                      >
                        {item.productTitle}
                      </Link>
                      <span className="ml-2 text-xs text-zinc-500">
                        {item.variantLabel} &middot; x{item.quantity}
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      {order.status === "DELIVERED" && (
                        <Link
                          href={`/products/${item.product.slug}#reviews`}
                          className="text-xs font-semibold text-emerald-700 hover:underline"
                        >
                          Write Review
                        </Link>
                      )}
                      <span className="font-mono text-sm font-semibold text-zinc-900">
                        {formatBdtPrice(item.unitPriceBdt * item.quantity)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-100 pt-3">
                <Link
                  href={`/track?orderNumber=${encodeURIComponent(order.orderNumber)}&phone=${encodeURIComponent(order.customerPhone)}`}
                  className="text-xs font-semibold text-zinc-900 underline underline-offset-4 hover:text-zinc-700"
                >
                  Track Progress &rarr;
                </Link>
                <span className="font-mono text-sm font-bold text-zinc-900">
                  Total: {formatBdtPrice(order.grandTotal)}
                </span>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

export default function AccountPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-zinc-200/70" />}>
        <AccountOrdersContent />
      </Suspense>
    </div>
  );
}
