"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatBdt } from "@/lib/admin-utils";
import { BD_DISTRICTS_BY_DIVISION, BD_DIVISIONS } from "@/lib/order-utils";
import { useToast } from "@/components/admin/ToastProvider";

export interface VariantOption {
  id: string;
  sku: string;
  label: string;
  productName: string;
  defaultPrice: number;
  stockQty: number;
  fulfillmentMode: string;
}

export function OfflineOrderForm({ variants }: { variants: VariantOption[] }) {
  const router = useRouter();
  const { showToast } = useToast();

  const [source, setSource] = useState<"FACEBOOK" | "WHATSAPP" | "WALK_IN">(
    "FACEBOOK"
  );
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [division, setDivision] = useState("Dhaka");
  const [district, setDistrict] = useState("Dhaka");
  const [address, setAddress] = useState("");
  const [deliveryFee, setDeliveryFee] = useState(0);
  const [discountTotal, setDiscountTotal] = useState(0);
  const [paidAmount, setPaidAmount] = useState(0);
  const [paymentStatus, setPaymentStatus] = useState<
    "UNPAID" | "PARTIAL_PAID" | "PAID"
  >("UNPAID");
  const [adminNote, setAdminNote] = useState("");
  const [confirmImmediately, setConfirmImmediately] = useState(true);
  const [lines, setLines] = useState<
    Array<{ variantId: string; quantity: number }>
  >([{ variantId: variants[0]?.id ?? "", quantity: 1 }]);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const variantById = new Map(variants.map((v) => [v.id, v]));
  const subtotal = lines.reduce((sum, line) => {
    const v = variantById.get(line.variantId);
    return sum + (v ? v.defaultPrice * line.quantity : 0);
  }, 0);
  const grandTotal = Math.max(0, subtotal + deliveryFee - discountTotal);

  const districts = BD_DISTRICTS_BY_DIVISION[division] ?? [division];

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          source,
          customerName,
          customerPhone,
          division,
          district,
          address,
          deliveryFee: Number(deliveryFee) || 0,
          discountTotal: Number(discountTotal) || 0,
          paidAmount: Number(paidAmount) || 0,
          paymentStatus,
          adminNote: adminNote.trim() || undefined,
          confirmImmediately,
          items: lines.filter((l) => l.variantId && l.quantity > 0),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Failed to create offline order.");
        return;
      }
      showToast(`Order ${data.order.orderNumber} created!`, "success");
      router.push("/admin/orders");
    } catch {
      setErrorMsg("Network error creating order.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">
            Create Offline Order
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            Log Facebook, WhatsApp, or Walk-in orders using the live catalog.
          </p>
        </div>
        <Link
          href="/admin/orders"
          className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
        >
          &larr; Back to Orders
        </Link>
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-5 rounded-2xl border border-zinc-200 bg-white p-6"
      >
        {errorMsg && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {errorMsg}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-3">
          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-zinc-700">Order Source</span>
            <select
              value={source}
              onChange={(e) =>
                setSource(e.target.value as "FACEBOOK" | "WHATSAPP" | "WALK_IN")
              }
              className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm"
            >
              <option value="FACEBOOK">Facebook</option>
              <option value="WHATSAPP">WhatsApp</option>
              <option value="WALK_IN">Walk-in</option>
            </select>
          </label>
          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-zinc-700">Customer Name *</span>
            <input
              type="text"
              required
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
            />
          </label>
          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-zinc-700">BD Phone *</span>
            <input
              type="tel"
              required
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              placeholder="01XXXXXXXXX"
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 font-mono text-sm"
            />
          </label>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-zinc-700">Division</span>
            <select
              value={division}
              onChange={(e) => {
                setDivision(e.target.value);
                setDistrict(BD_DISTRICTS_BY_DIVISION[e.target.value]?.[0] ?? e.target.value);
              }}
              className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm"
            >
              {BD_DIVISIONS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-zinc-700">District</span>
            <select
              value={district}
              onChange={(e) => setDistrict(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm"
            >
              {districts.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-zinc-700">Address *</span>
            <input
              type="text"
              required
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Area / Road / Shop Pickup"
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
            />
          </label>
        </div>

        <div className="space-y-2.5 border-t border-zinc-100 pt-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
              Line Items
            </h2>
            <button
              type="button"
              onClick={() =>
                setLines((prev) => [
                  ...prev,
                  { variantId: variants[0]?.id ?? "", quantity: 1 },
                ])
              }
              className="text-xs font-semibold text-zinc-900 underline underline-offset-4"
            >
              + Add Item
            </button>
          </div>

          {lines.map((line, idx) => (
            <div key={idx} className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center">
              <select
                value={line.variantId}
                onChange={(e) =>
                  setLines((prev) =>
                    prev.map((x, i) =>
                      i === idx ? { ...x, variantId: e.target.value } : x
                    )
                  )
                }
                className="w-full min-w-0 flex-1 truncate rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs"
              >
                {variants.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.productName} — {v.label} ({v.sku}) · {formatBdt(v.defaultPrice)} · Stock:{" "}
                    {v.stockQty} [{v.fulfillmentMode}]
                  </option>
                ))}
              </select>
              <div className="flex shrink-0 items-center gap-2">
                <input
                  type="number"
                  min={1}
                  aria-label="Quantity"
                  value={line.quantity}
                  onChange={(e) =>
                    setLines((prev) =>
                      prev.map((x, i) =>
                        i === idx
                          ? { ...x, quantity: Math.max(1, Number(e.target.value) || 1) }
                          : x
                      )
                    )
                  }
                  className="w-20 shrink-0 rounded-lg border border-zinc-300 px-2.5 py-2 font-mono text-xs"
                />
                {lines.length > 1 && (
                  <button
                    type="button"
                    aria-label="Remove item"
                    onClick={() => setLines((prev) => prev.filter((_, i) => i !== idx))}
                    className="shrink-0 rounded-lg border border-zinc-200 px-2.5 py-2 text-xs text-red-600 hover:bg-red-50"
                  >
                    &times;
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="grid gap-3 border-t border-zinc-100 pt-4 sm:grid-cols-4">
          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-zinc-700">Delivery Fee</span>
            <input
              type="number"
              min={0}
              value={deliveryFee}
              onChange={(e) => setDeliveryFee(Number(e.target.value))}
              className="w-full rounded-lg border border-zinc-300 px-2.5 py-2 font-mono text-xs"
            />
          </label>
          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-zinc-700">Discount</span>
            <input
              type="number"
              min={0}
              value={discountTotal}
              onChange={(e) => setDiscountTotal(Number(e.target.value))}
              className="w-full rounded-lg border border-zinc-300 px-2.5 py-2 font-mono text-xs"
            />
          </label>
          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-zinc-700">Paid Amount</span>
            <input
              type="number"
              min={0}
              value={paidAmount}
              onChange={(e) => setPaidAmount(Number(e.target.value))}
              className="w-full rounded-lg border border-zinc-300 px-2.5 py-2 font-mono text-xs"
            />
          </label>
          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-zinc-700">Payment Status</span>
            <select
              value={paymentStatus}
              onChange={(e) =>
                setPaymentStatus(
                  e.target.value as "UNPAID" | "PARTIAL_PAID" | "PAID"
                )
              }
              className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-2 text-xs"
            >
              <option value="UNPAID">Unpaid</option>
              <option value="PARTIAL_PAID">Partial Paid</option>
              <option value="PAID">Paid</option>
            </select>
          </label>
        </div>

        <label className="block space-y-1 text-xs">
          <span className="font-semibold text-zinc-700">Admin Note</span>
          <textarea
            rows={2}
            value={adminNote}
            onChange={(e) => setAdminNote(e.target.value)}
            placeholder="Messenger/WhatsApp chat reference, delivery instructions..."
            className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-xs"
          />
        </label>

        <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-zinc-800">
          <input
            type="checkbox"
            checked={confirmImmediately}
            onChange={(e) => setConfirmImmediately(e.target.checked)}
            className="h-4 w-4 rounded border-zinc-300 accent-zinc-900"
          />
          Confirm immediately and atomically deduct stock for IN_STOCK items
        </label>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-200 pt-4">
          <p className="font-mono text-base font-bold text-zinc-900">
            Total: {formatBdt(grandTotal)}
          </p>
          <button
            type="submit"
            disabled={submitting}
            className="rounded-lg bg-zinc-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-60"
          >
            {submitting ? "Creating Order..." : "Create Offline Order"}
          </button>
        </div>
      </form>
    </div>
  );
}
