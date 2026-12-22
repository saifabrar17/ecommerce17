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
  title: "Account Overview",
};

const ACTIVE_PREBOOK_STATUSES = [
  "PENDING_CONFIRMATION",
  "CONFIRMED",
  "SOURCING_CHINA",
  "IN_TRANSIT",
  "ARRIVED_BD",
  "PACKED",
  "SHIPPED",
] as const;

async function AccountOverviewContent() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login?callbackUrl=/account");
  }

  const userId = session.user.id;

  const [
    totalOrders,
    activePreBooks,
    deliveredOrders,
    savedAddresses,
    recentOrders,
  ] = await Promise.all([
    db.order.count({ where: { userId } }),
    db.order.count({
      where: {
        userId,
        orderType: { in: ["PRE_BOOK", "MIXED"] },
        status: { in: [...ACTIVE_PREBOOK_STATUSES] },
      },
    }),
    db.order.count({
      where: { userId, status: "DELIVERED" },
    }),
    db.customerAddress.count({ where: { userId } }),
    db.order.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 3,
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
            productTitle: true,
            quantity: true,
          },
        },
      },
    }),
  ]);

  const stats = [
    {
      label: "Total Orders",
      value: totalOrders,
      href: "/account/orders",
    },
    {
      label: "Active Pre-Books",
      value: activePreBooks,
      href: "/account/orders?filter=pre_book",
    },
    {
      label: "Delivered Orders",
      value: deliveredOrders,
      href: "/account/orders?filter=delivered",
    },
    {
      label: "Saved Addresses",
      value: savedAddresses,
      href: "/account/addresses",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => (
          <Link
            key={stat.label}
            href={stat.href}
            className="rounded-2xl border border-zinc-200 bg-white p-5 transition hover:border-zinc-300 hover:shadow-xs dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700"
          >
            <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              {stat.label}
            </p>
            <p className="mt-2 font-mono text-2xl font-bold text-zinc-900 tabular-nums dark:text-zinc-100">
              {stat.value}
            </p>
          </Link>
        ))}
      </div>

      {/* Latest 3 Orders */}
      <section className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 pb-3 dark:border-zinc-800">
          <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
            Recent Orders
          </h2>
          <Link
            href="/account/orders"
            className="text-xs font-semibold text-zinc-700 underline underline-offset-4 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-white"
          >
            View All Orders &rarr;
          </Link>
        </div>

        {recentOrders.length === 0 ? (
          <div className="py-10 text-center">
            <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
              No orders yet
            </p>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              Orders you place while signed in will appear here.
            </p>
            <Link
              href="/products"
              className="mt-4 inline-flex rounded-xl bg-zinc-900 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
            >
              Browse Products
            </Link>
          </div>
        ) : (
          <div className="mt-3 divide-y divide-zinc-100 dark:divide-zinc-800">
            {recentOrders.map((order) => {
              const totalQty = order.items.reduce((sum, i) => sum + i.quantity, 0);
              return (
                <div
                  key={order.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/account/orders/${encodeURIComponent(order.orderNumber)}`}
                        className="font-mono text-sm font-bold text-zinc-900 hover:underline dark:text-zinc-100"
                      >
                        {order.orderNumber}
                      </Link>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${ORDER_STATUS_CLASSES[order.status]}`}
                      >
                        {ORDER_STATUS_LABELS[order.status]}
                      </span>
                      <span className="rounded-full border border-zinc-200 bg-zinc-50 px-2 py-0.5 text-[11px] font-medium text-zinc-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                        {PAYMENT_STATUS_LABELS[order.paymentStatus]}
                      </span>
                    </div>
                    <p className="mt-1 truncate text-xs text-zinc-500 dark:text-zinc-400">
                      {new Date(order.createdAt).toLocaleDateString("en-GB", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}{" "}
                      &middot; {totalQty} {totalQty === 1 ? "item" : "items"}
                      {order.items[0] ? ` (${order.items[0].productTitle})` : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-sm font-bold text-zinc-900 tabular-nums dark:text-zinc-100">
                      {formatBdtPrice(order.grandTotal)}
                    </span>
                    <Link
                      href={`/account/orders/${encodeURIComponent(order.orderNumber)}`}
                      className="rounded-lg border border-zinc-200 px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
                    >
                      Details
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Quick Links */}
      <div className="grid gap-3 sm:grid-cols-3">
        <Link
          href="/account/addresses"
          className="rounded-2xl border border-zinc-200 bg-white p-4 transition hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700"
        >
          <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            Saved Addresses
          </p>
          <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
            Manage delivery addresses for faster checkout auto-fill.
          </p>
        </Link>
        <Link
          href="/account/profile"
          className="rounded-2xl border border-zinc-200 bg-white p-4 transition hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700"
        >
          <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            Profile &amp; Password
          </p>
          <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
            Update your name, BD phone number, or change your password.
          </p>
        </Link>
        <Link
          href="/account/warranty"
          className="rounded-2xl border border-zinc-200 bg-white p-4 transition hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700"
        >
          <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            My Warranty &amp; IMEIs
          </p>
          <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
            Check serial numbers and active warranty countdowns.
          </p>
        </Link>
      </div>
    </div>
  );
}

export default function AccountPage() {
  return (
    <Suspense
      fallback={
        <div className="h-64 animate-pulse rounded-2xl bg-zinc-200/70 dark:bg-zinc-800/70" />
      }
    >
      <AccountOverviewContent />
    </Suspense>
  );
}
