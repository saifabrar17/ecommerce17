"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { useCart } from "@/components/store/CartProvider";
import { useIsHydrated } from "@/lib/use-is-hydrated";
import { formatBdtPrice } from "@/lib/store-utils";
import {
  BD_DISTRICTS_BY_DIVISION,
  BD_DIVISIONS,
  isValidBdPhone,
} from "@/lib/order-utils";
import { useToast } from "@/components/admin/ToastProvider";
import { TurnstileWidget } from "@/components/ui/TurnstileWidget";

const TURNSTILE_SITE_KEY = (
  process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? ""
).trim();

interface CreatedOrderSummary {
  orderNumber: string;
  customerPhone: string;
  orderType: string;
  grandTotal: number;
}

interface SavedCheckoutAddress {
  id: string;
  label: string;
  recipientName: string;
  phone: string;
  division: string;
  district: string;
  address: string;
  isDefaultShipping: boolean;
  isDefaultBilling: boolean;
}

export function CheckoutClient({
  initialName,
  initialPhone,
  savedAddresses = [],
}: {
  initialName?: string;
  initialPhone?: string;
  savedAddresses?: SavedCheckoutAddress[];
}) {
  const { items, inStockItems, preBookItems, subtotal, clearCart } = useCart();
  const hydrated = useIsHydrated();
  const { showToast } = useToast();

  const defaultAddr =
    savedAddresses.find((a) => a.isDefaultShipping) ??
    savedAddresses[0] ??
    null;

  const [selectedAddressId, setSelectedAddressId] = useState<string>(
    defaultAddr?.id ?? ""
  );
  const [customerName, setCustomerName] = useState(
    defaultAddr?.recipientName ?? initialName ?? ""
  );
  const [customerPhone, setCustomerPhone] = useState(
    defaultAddr?.phone ?? initialPhone ?? ""
  );
  const [division, setDivision] = useState<string>(
    defaultAddr?.division ?? "Dhaka"
  );
  const [district, setDistrict] = useState<string>(
    defaultAddr?.district ?? "Dhaka"
  );
  const [address, setAddress] = useState(defaultAddr?.address ?? "");
  const [note, setNote] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [createdOrder, setCreatedOrder] = useState<CreatedOrderSummary | null>(
    null
  );

  const handleTurnstileVerify = useCallback((token: string) => {
    setTurnstileToken(token);
  }, []);

  const handleTurnstileExpire = useCallback(() => {
    setTurnstileToken("");
  }, []);

  const handleTurnstileError = useCallback(() => {
    setTurnstileToken("");
    setErrorMsg("Verification widget failed to load. Please refresh and try again.");
  }, []);

  function resetTurnstile() {
    setTurnstileToken("");
    setTurnstileResetKey((prev) => prev + 1);
  }

  function applySavedAddress(addr: SavedCheckoutAddress) {
    setSelectedAddressId(addr.id);
    setCustomerName(addr.recipientName);
    setCustomerPhone(addr.phone);
    setDivision(addr.division);
    setDistrict(addr.district);
    setAddress(addr.address);
    setErrorMsg(null);
  }

  const districts = BD_DISTRICTS_BY_DIVISION[division] ?? [division];

  function handleDivisionChange(nextDiv: string) {
    setDivision(nextDiv);
    const nextDistricts = BD_DISTRICTS_BY_DIVISION[nextDiv] ?? [nextDiv];
    setDistrict(nextDistricts[0]);
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMsg(null);

    if (!isValidBdPhone(customerPhone)) {
      setErrorMsg("Enter a valid Bangladesh phone number (01XXXXXXXXX).");
      return;
    }

    if (items.length === 0) {
      setErrorMsg("Your cart is empty.");
      return;
    }

    if (TURNSTILE_SITE_KEY && !turnstileToken) {
      setErrorMsg("Please complete the verification check.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName,
          customerPhone,
          division,
          district,
          address,
          note: note.trim() || undefined,
          turnstileToken,
          items: items.map((item) => ({
            productId: item.productId,
            variantId: item.variantId,
            quantity: item.quantity,
          })),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Could not place your order.");
        resetTurnstile();
        return;
      }

      setCreatedOrder({
        orderNumber: data.order.orderNumber,
        customerPhone: data.order.customerPhone,
        orderType: data.order.orderType,
        grandTotal: data.order.grandTotal,
      });
      clearCart();
      showToast(`Order ${data.order.orderNumber} placed successfully!`, "success");
    } catch {
      setErrorMsg("Network error while placing your order. Please try again.");
      resetTurnstile();
    } finally {
      setSubmitting(false);
    }
  }

  if (!hydrated) {
    return (
      <div className="grid gap-8 lg:grid-cols-12">
        <div className="h-96 animate-pulse rounded-2xl bg-zinc-200/70 lg:col-span-7" />
        <div className="h-64 animate-pulse rounded-2xl bg-zinc-200/70 lg:col-span-5" />
      </div>
    );
  }

  if (createdOrder) {
    return (
      <div className="mx-auto max-w-xl rounded-3xl border border-emerald-200 bg-white p-8 text-center shadow-xs">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} className="h-6 w-6">
            <path d="m5 12 5 5L20 7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
        <h1 className="mt-4 text-2xl font-bold tracking-tight text-zinc-900">
          Order Received!
        </h1>
        <p className="mt-2 text-sm text-zinc-600">
          Thank you for ordering with Buynify. Our team will call you on{" "}
          <strong className="font-mono text-zinc-900">
            {createdOrder.customerPhone}
          </strong>{" "}
          to confirm delivery fee and dispatch timing.
        </p>

        <div className="mt-6 rounded-2xl border border-zinc-200 bg-zinc-50 p-4 text-sm">
          <div className="flex items-center justify-between py-1">
            <span className="text-zinc-500">Order Number</span>
            <span className="font-mono font-bold text-zinc-900">
              {createdOrder.orderNumber}
            </span>
          </div>
          <div className="flex items-center justify-between py-1">
            <span className="text-zinc-500">Status</span>
            <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
              Pending Confirmation
            </span>
          </div>
          <div className="flex items-center justify-between py-1">
            <span className="text-zinc-500">Estimated Total</span>
            <span className="font-mono font-bold text-zinc-900">
              {formatBdtPrice(createdOrder.grandTotal)}
            </span>
          </div>
          <div className="flex items-center justify-between py-1">
            <span className="text-zinc-500">Payment Method</span>
            <span className="text-xs font-medium text-zinc-800">
              Cash on Delivery / Manual
            </span>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Link
            href={`/track?orderNumber=${encodeURIComponent(createdOrder.orderNumber)}&phone=${encodeURIComponent(createdOrder.customerPhone)}`}
            className="rounded-xl bg-zinc-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800"
          >
            Track This Order
          </Link>
          <Link
            href="/products"
            className="rounded-xl border border-zinc-300 bg-white px-5 py-2.5 text-sm font-semibold text-zinc-800 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            Continue Shopping
          </Link>
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="rounded-3xl border border-dashed border-zinc-300 bg-white px-6 py-16 text-center">
        <h1 className="text-2xl font-bold text-zinc-900">
          Your cart is empty
        </h1>
        <p className="mt-2 text-sm text-zinc-600">
          Add items to your cart before proceeding to checkout.
        </p>
        <Link
          href="/products"
          className="mt-5 inline-block rounded-xl bg-zinc-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800"
        >
          Browse Products
        </Link>
      </div>
    );
  }

  const isMixed = inStockItems.length > 0 && preBookItems.length > 0;

  return (
    <div className="grid min-w-0 gap-8 lg:grid-cols-12">
      <div className="min-w-0 space-y-5 lg:col-span-7">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100 sm:text-3xl">
            Checkout
          </h1>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Guest checkout enabled &mdash; no account or online payment required.
          </p>
        </div>

        {savedAddresses.length > 0 && (
          <div className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Use a Saved Address
              </p>
              <Link
                href="/account/addresses"
                className="text-xs font-medium text-zinc-600 underline underline-offset-4 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
              >
                Manage
              </Link>
            </div>
            <div className="flex flex-wrap gap-2">
              {savedAddresses.map((addr) => {
                const isSelected = selectedAddressId === addr.id;
                return (
                  <button
                    key={addr.id}
                    type="button"
                    onClick={() => applySavedAddress(addr)}
                    className={`rounded-xl border px-3 py-2 text-left text-xs transition ${
                      isSelected
                        ? "border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900"
                        : "border-zinc-200 bg-zinc-50 text-zinc-800 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                    }`}
                  >
                    <span className="font-semibold">
                      {addr.label}
                      {addr.isDefaultShipping ? " (Default)" : ""}
                    </span>
                    <span className="mt-0.5 block opacity-80">
                      {addr.district}, {addr.division}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6 dark:border-zinc-800 dark:bg-zinc-900"
        >
          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
            >
              {errorMsg}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-zinc-800 dark:text-zinc-200">Full Name *</span>
              <input
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="e.g., Tanvir Ahmed"
                className="w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-sm text-zinc-900 outline-none focus:border-zinc-900 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:focus:border-zinc-400"
              />
            </label>

            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-zinc-800 dark:text-zinc-200">
                BD Phone Number *
              </span>
              <input
                type="tel"
                required
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="01XXXXXXXXX"
                className="w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 font-mono text-sm text-zinc-900 outline-none focus:border-zinc-900 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:focus:border-zinc-400"
              />
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-zinc-800 dark:text-zinc-200">Division *</span>
              <select
                value={division}
                onChange={(e) => handleDivisionChange(e.target.value)}
                className="w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-sm text-zinc-900 outline-none focus:border-zinc-900 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:focus:border-zinc-400"
              >
                {BD_DIVISIONS.map((div) => (
                  <option key={div} value={div}>
                    {div}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-zinc-800 dark:text-zinc-200">District *</span>
              <select
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                className="w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-sm text-zinc-900 outline-none focus:border-zinc-900 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:focus:border-zinc-400"
              >
                {districts.map((dist) => (
                  <option key={dist} value={dist}>
                    {dist}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="block space-y-1.5 text-sm">
            <span className="font-medium text-zinc-800 dark:text-zinc-200">Delivery Address *</span>
            <textarea
              required
              rows={3}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="House, Road, Block/Area, Landmark..."
              className="w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-sm text-zinc-900 outline-none focus:border-zinc-900 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:focus:border-zinc-400"
            />
          </label>

          <label className="block space-y-1.5 text-sm">
            <span className="font-medium text-zinc-800 dark:text-zinc-200">
              Order Note (Optional)
            </span>
            <textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Preferred call time, split delivery preference, gift note..."
              className="w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-sm text-zinc-900 outline-none focus:border-zinc-900 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:focus:border-zinc-400"
            />
          </label>

          <div className="rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-xs text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
            <strong>Payment Method (Phase 1):</strong> Cash on Delivery / Manual
            Confirmation. We will call you to confirm stock availability,
            delivery charge, and final total before dispatching.
          </div>

          <TurnstileWidget
            siteKey={TURNSTILE_SITE_KEY}
            onVerify={handleTurnstileVerify}
            onExpire={handleTurnstileExpire}
            onError={handleTurnstileError}
            resetKey={turnstileResetKey}
          />

          <button
            type="submit"
            disabled={submitting || (Boolean(TURNSTILE_SITE_KEY) && !turnstileToken)}
            className="w-full rounded-xl bg-zinc-900 px-5 py-3 text-sm font-semibold text-white transition hover:bg-zinc-800 disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
          >
            {submitting
              ? "Placing Order..."
              : `Place Order (${formatBdtPrice(subtotal)})`}
          </button>
        </form>
      </div>

      <aside className="min-w-0 space-y-4 lg:col-span-5">
        <div className="sticky top-28 space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
              Order Items ({items.reduce((s, i) => s + i.quantity, 0)})
            </h2>
            <Link
              href="/cart"
              className="text-xs font-medium text-zinc-600 underline underline-offset-4 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
            >
              Edit Cart
            </Link>
          </div>

          {isMixed && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              Mixed order: contains both <strong>In-Stock</strong> and{" "}
              <strong>Pre-Book</strong> items.
            </div>
          )}

          <div className="max-h-96 space-y-3 overflow-y-auto pr-1">
            {items.map((item) => (
              <div
                key={item.variantId}
                className="flex items-start justify-between gap-3 border-b border-zinc-100 pb-3 last:border-b-0 last:pb-0"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                        item.itemFulfillmentMode === "PRE_BOOK"
                          ? "bg-amber-100 text-amber-800"
                          : "bg-emerald-100 text-emerald-800"
                      }`}
                    >
                      {item.itemFulfillmentMode === "PRE_BOOK"
                        ? "Pre-Book"
                        : "In-Stock"}
                    </span>
                    <span className="font-mono text-[10px] text-zinc-500">
                      x{item.quantity}
                    </span>
                  </div>
                  <p className="mt-1 break-words text-sm font-medium text-zinc-900 sm:truncate">
                    {item.name}
                  </p>
                  <p className="break-words text-xs text-zinc-500">{item.variantLabel}</p>
                </div>
                <span className="shrink-0 font-mono text-sm font-semibold text-zinc-900 tabular-nums">
                  {formatBdtPrice(item.unitPriceBdt * item.quantity)}
                </span>
              </div>
            ))}
          </div>

          <dl className="space-y-2 border-t border-zinc-200 pt-3 text-sm">
            <div className="flex justify-between text-zinc-600">
              <dt>Subtotal</dt>
              <dd className="font-mono font-semibold text-zinc-900">
                {formatBdtPrice(subtotal)}
              </dd>
            </div>
            <div className="flex justify-between text-zinc-600">
              <dt>Delivery Fee</dt>
              <dd className="text-xs text-zinc-500">Confirmed via phone</dd>
            </div>
            <div className="flex justify-between border-t border-zinc-100 pt-2 text-base font-bold text-zinc-900">
              <dt>Payable on Delivery (Est.)</dt>
              <dd className="font-mono">{formatBdtPrice(subtotal)}</dd>
            </div>
          </dl>
        </div>
      </aside>
    </div>
  );
}
