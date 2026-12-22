import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { getWarrantyRemainingDays } from "@/lib/order-utils";

export const metadata: Metadata = {
  title: "My Warranty & IMEIs",
};

function formatDate(d: Date | null): string {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

async function WarrantyContent() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login?callbackUrl=/account/warranty");
  }

  const units = await db.inventoryUnit.findMany({
    where: {
      orderItem: {
        order: {
          userId: session.user.id,
          status: "DELIVERED",
        },
      },
    },
    orderBy: { warrantyEndsAt: "desc" },
    select: {
      id: true,
      imeiOrSerial: true,
      status: true,
      warrantyStartsAt: true,
      warrantyEndsAt: true,
      variant: {
        select: {
          label: true,
          warrantyMonths: true,
          product: {
            select: {
              name: true,
              slug: true,
            },
          },
        },
      },
      orderItem: {
        select: {
          productTitle: true,
          variantLabel: true,
          order: {
            select: {
              orderNumber: true,
              createdAt: true,
            },
          },
        },
      },
    },
  });

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-bold text-zinc-900 dark:text-zinc-100">
          My Warranty &amp; IMEIs
        </h2>
        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          Serialized devices and warranty coverage from your delivered orders.
        </p>
      </div>

      {units.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-300 bg-white px-6 py-14 text-center dark:border-zinc-700 dark:bg-zinc-900">
          <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            No serialized warranty items yet
          </p>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            Devices with IMEI or serial numbers from your delivered orders will
            automatically appear here with their active warranty countdown.
          </p>
          <Link
            href="/account/orders"
            className="mt-4 inline-block text-xs font-semibold text-zinc-900 underline underline-offset-4 dark:text-zinc-100"
          >
            View My Orders &rarr;
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {units.map((unit) => {
            const remainingDays = getWarrantyRemainingDays(unit.warrantyEndsAt);
            const isActive = remainingDays !== null && remainingDays > 0;
            const productName =
              unit.orderItem?.productTitle ?? unit.variant.product.name;
            const variantLabel =
              unit.orderItem?.variantLabel ?? unit.variant.label;

            return (
              <article
                key={unit.id}
                className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900"
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/products/${unit.variant.product.slug}`}
                      className="text-sm font-bold text-zinc-900 hover:underline dark:text-zinc-100"
                    >
                      {productName}
                    </Link>
                    <span className="text-xs text-zinc-500 dark:text-zinc-400">
                      {variantLabel}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-600 dark:text-zinc-400">
                    <span>
                      IMEI / Serial:{" "}
                      <strong className="font-mono text-zinc-900 dark:text-zinc-100">
                        {unit.imeiOrSerial}
                      </strong>
                    </span>
                    {unit.orderItem?.order && (
                      <span>
                        Order:{" "}
                        <Link
                          href={`/account/orders/${encodeURIComponent(unit.orderItem.order.orderNumber)}`}
                          className="font-mono font-medium text-zinc-900 underline underline-offset-2 dark:text-zinc-200"
                        >
                          {unit.orderItem.order.orderNumber}
                        </Link>
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-500 dark:text-zinc-400">
                    <span>Start: {formatDate(unit.warrantyStartsAt)}</span>
                    <span>Ends: {formatDate(unit.warrantyEndsAt)}</span>
                  </div>
                </div>

                <div className="shrink-0">
                  {remainingDays === null ? (
                    <span className="inline-flex items-center rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1 text-xs font-semibold text-zinc-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                      Pending Activation
                    </span>
                  ) : isActive ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/60 dark:text-emerald-300">
                      <span
                        className="h-1.5 w-1.5 rounded-full bg-emerald-600 dark:bg-emerald-400"
                        aria-hidden="true"
                      />
                      Active ({remainingDays}{" "}
                      {remainingDays === 1 ? "day" : "days"} left)
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-red-50 px-3 py-1 text-xs font-semibold text-red-800 dark:border-red-800/60 dark:bg-red-950/60 dark:text-red-300">
                      <span
                        className="h-1.5 w-1.5 rounded-full bg-red-500"
                        aria-hidden="true"
                      />
                      Expired
                    </span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function AccountWarrantyPage() {
  return (
    <Suspense
      fallback={
        <div className="h-64 animate-pulse rounded-2xl bg-zinc-200/70 dark:bg-zinc-800/70" />
      }
    >
      <WarrantyContent />
    </Suspense>
  );
}
