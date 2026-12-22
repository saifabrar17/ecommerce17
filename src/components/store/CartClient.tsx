"use client";

import Link from "next/link";
import { useCart, type CartItem } from "@/components/store/CartProvider";
import { useIsHydrated } from "@/lib/use-is-hydrated";
import { formatBdtPrice } from "@/lib/store-utils";
import { ProductVisual } from "@/components/store/ProductVisual";

function CartLine({
  item,
  onUpdateQty,
  onRemove,
}: {
  item: CartItem;
  onUpdateQty: (variantId: string, qty: number) => void;
  onRemove: (variantId: string) => void;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-3 overflow-hidden rounded-2xl border border-zinc-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between dark:border-zinc-800 dark:bg-zinc-900">
      <div className="flex min-w-0 flex-1 items-start gap-3 sm:items-center sm:gap-3.5">
        <Link
          href={`/products/${item.slug}`}
          className="h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-zinc-100 bg-zinc-50 sm:h-20 sm:w-20 dark:border-zinc-800 dark:bg-zinc-800/60"
        >
          <ProductVisual
            src={item.imageUrl}
            alt={item.name}
            categorySlug={item.categorySlug}
            brandName={item.brandName}
            compact
            className="h-full w-full"
            imgClassName="h-full w-full object-contain p-1.5"
          />
        </Link>

        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              {item.brandName}
            </span>
            <span
              className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                item.itemFulfillmentMode === "PRE_BOOK"
                  ? "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-300"
                  : "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-300"
              }`}
            >
              {item.itemFulfillmentMode === "PRE_BOOK" ? "Pre-Book" : "In Stock"}
            </span>
          </div>
          <Link
            href={`/products/${item.slug}`}
            className="block break-words text-sm font-semibold text-zinc-900 hover:underline sm:truncate dark:text-zinc-100"
          >
            {item.name}
          </Link>
          <p className="break-words text-xs text-zinc-600 dark:text-zinc-400">
            {item.variantLabel} &middot; <span className="font-mono break-all">{item.sku}</span>
          </p>
          {item.itemFulfillmentMode === "PRE_BOOK" && item.preBookEtaText && (
            <p className="text-[11px] font-medium text-amber-700 dark:text-amber-400">
              ETA: {item.preBookEtaText}
            </p>
          )}
        </div>
      </div>

      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-zinc-100 pt-3 sm:flex-nowrap sm:justify-end sm:gap-4 sm:border-t-0 sm:pt-0 dark:border-zinc-800">
        <div className="inline-flex items-center rounded-lg border border-zinc-300 bg-white dark:border-zinc-700 dark:bg-zinc-900">
          <button
            type="button"
            aria-label={`Decrease quantity for ${item.name}`}
            onClick={() => onUpdateQty(item.variantId, item.quantity - 1)}
            className="px-2.5 py-1.5 text-sm font-semibold text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            &minus;
          </button>
          <span className="min-w-8 text-center font-mono text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            {item.quantity}
          </span>
          <button
            type="button"
            aria-label={`Increase quantity for ${item.name}`}
            onClick={() => onUpdateQty(item.variantId, item.quantity + 1)}
            disabled={
              item.itemFulfillmentMode === "IN_STOCK" &&
              typeof item.maxStockQty === "number" &&
              item.quantity >= item.maxStockQty
            }
            className="px-2.5 py-1.5 text-sm font-semibold text-zinc-700 hover:bg-zinc-100 disabled:opacity-40 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            +
          </button>
        </div>

        <div className="text-right">
          <p className="font-mono text-sm font-bold text-zinc-900 tabular-nums dark:text-zinc-100">
            {formatBdtPrice(item.unitPriceBdt * item.quantity)}
          </p>
          <p className="font-mono text-[11px] text-zinc-500 tabular-nums dark:text-zinc-400">
            {formatBdtPrice(item.unitPriceBdt)} each
          </p>
        </div>

        <button
          type="button"
          onClick={() => onRemove(item.variantId)}
          aria-label={`Remove ${item.name} from cart`}
          className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-red-50 hover:text-red-600 dark:text-zinc-500 dark:hover:bg-red-950/60"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="h-4 w-4">
            <path d="M18 6 6 18M6 6l12 12" strokeLinecap="round" />
          </svg>
        </button>
      </div>
    </div>
  );
}

export function CartClient() {
  const { items, inStockItems, preBookItems, subtotal, updateQuantity, removeItem, clearCart } =
    useCart();
  const hydrated = useIsHydrated();

  if (!hydrated) {
    return (
      <div className="space-y-4">
        <div className="h-28 animate-pulse rounded-2xl bg-zinc-200/70 dark:bg-zinc-800/70" />
        <div className="h-28 animate-pulse rounded-2xl bg-zinc-200/70 dark:bg-zinc-800/70" />
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="rounded-3xl border border-dashed border-zinc-300 bg-white px-6 py-16 text-center dark:border-zinc-700 dark:bg-zinc-900">
        <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
          Your cart is empty
        </h1>
        <p className="mx-auto mt-2 max-w-md text-sm text-zinc-600 dark:text-zinc-400">
          Explore ready-to-ship tech and transparent China air-cargo pre-books.
          You can combine in-stock and pre-book items in a single order.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/products"
            className="rounded-xl bg-zinc-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
          >
            Browse Products
          </Link>
          <Link
            href="/track"
            className="rounded-xl border border-zinc-300 bg-white px-5 py-2.5 text-sm font-semibold text-zinc-800 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            Track an Order
          </Link>
        </div>
      </div>
    );
  }

  const isMixed = inStockItems.length > 0 && preBookItems.length > 0;

  return (
    <div className="grid min-w-0 gap-8 lg:grid-cols-12">
      <div className="min-w-0 space-y-6 lg:col-span-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl dark:text-zinc-100">
              Shopping Cart
            </h1>
            <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
              {items.reduce((sum, i) => sum + i.quantity, 0)} item(s) ready for
              phone-confirmed checkout.
            </p>
          </div>
          <button
            type="button"
            onClick={clearCart}
            className="text-xs font-medium text-zinc-500 underline underline-offset-4 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
          >
            Clear Cart
          </button>
        </div>

        {isMixed && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-900 sm:text-sm dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-200">
            <strong>Mixed Cart Notice:</strong> Your cart includes both{" "}
            <strong>In-Stock</strong> and <strong>Pre-Book</strong> items. Our
            team will confirm split or combined delivery timing with you over the
            phone before shipping.
          </div>
        )}

        {inStockItems.length > 0 && (
          <section className="space-y-3">
            <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              In-Stock &amp; Ready to Ship ({inStockItems.length})
            </h2>
            <div className="space-y-3">
              {inStockItems.map((item) => (
                <CartLine
                  key={item.variantId}
                  item={item}
                  onUpdateQty={updateQuantity}
                  onRemove={removeItem}
                />
              ))}
            </div>
          </section>
        )}

        {preBookItems.length > 0 && (
          <section className="space-y-3">
            <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-800 dark:text-amber-300">
              <span className="h-2 w-2 rounded-full bg-amber-500" />
              Pre-Book Items — China Air Cargo ({preBookItems.length})
            </h2>
            <div className="space-y-3">
              {preBookItems.map((item) => (
                <CartLine
                  key={item.variantId}
                  item={item}
                  onUpdateQty={updateQuantity}
                  onRemove={removeItem}
                />
              ))}
            </div>
          </section>
        )}
      </div>

      <aside className="min-w-0 lg:col-span-4">
        <div className="sticky top-28 space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
          <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">Order Summary</h2>

          <dl className="space-y-2.5 text-sm">
            <div className="flex items-center justify-between text-zinc-600 dark:text-zinc-400">
              <dt>Subtotal</dt>
              <dd className="font-mono font-semibold text-zinc-900 tabular-nums dark:text-zinc-100">
                {formatBdtPrice(subtotal)}
              </dd>
            </div>
            <div className="flex items-center justify-between text-zinc-600 dark:text-zinc-400">
              <dt>Delivery Fee</dt>
              <dd className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                Confirmed on phone
              </dd>
            </div>
            <div className="flex items-center justify-between border-t border-zinc-100 pt-3 text-base font-bold text-zinc-900 dark:border-zinc-800 dark:text-zinc-100">
              <dt>Estimated Total</dt>
              <dd className="font-mono tabular-nums">{formatBdtPrice(subtotal)}</dd>
            </div>
          </dl>

          <p className="rounded-xl bg-zinc-50 px-3 py-2.5 text-xs text-zinc-600 dark:bg-zinc-800/60 dark:text-zinc-400">
            No online payment required now. Orders are placed as{" "}
            <strong>Cash on Delivery / Manual Confirmation</strong> and verified
            via phone call.
          </p>

          <Link
            href="/checkout"
            className="block w-full rounded-xl bg-zinc-900 px-5 py-3 text-center text-sm font-semibold text-white transition hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
          >
            Proceed to Checkout &rarr;
          </Link>

          <Link
            href="/products"
            className="block w-full rounded-xl border border-zinc-200 px-5 py-2.5 text-center text-xs font-semibold text-zinc-700 hover:bg-zinc-50 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            Continue Shopping
          </Link>
        </div>
      </aside>
    </div>
  );
}
