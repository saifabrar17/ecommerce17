"use client";

import { useCallback, useEffect, useState } from "react";
import type { ReturnCondition, ReturnStatus } from "@prisma/client";
import { formatBdt } from "@/lib/admin-utils";
import {
  RETURN_CONDITION_LABELS,
  RETURN_STATUS_LABELS,
} from "@/lib/order-utils";
import { useToast } from "@/components/admin/ToastProvider";

interface DeliveredOrderOption {
  id: string;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  items: Array<{
    id: string;
    productTitle: string;
    variantLabel: string;
    quantity: number;
    unitPriceBdt: number;
  }>;
}

interface ReturnRecord {
  id: string;
  reason: string;
  condition: ReturnCondition;
  refundAmountBdt: number;
  restocked: boolean;
  status: ReturnStatus;
  adminNote: string | null;
  createdAt: string;
  order: {
    id: string;
    orderNumber: string;
    customerName: string;
    customerPhone: string;
  };
  items: Array<{
    id: string;
    quantity: number;
    orderItem: {
      productTitle: string;
      variantLabel: string;
      unitLandedCostBdt: number;
    };
  }>;
}

export function ReturnsManager() {
  const { showToast } = useToast();
  const [returns, setReturns] = useState<ReturnRecord[]>([]);
  const [deliveredOrders, setDeliveredOrders] = useState<DeliveredOrderOption[]>([]);
  const [loading, setLoading] = useState(true);

  const [orderId, setOrderId] = useState("");
  const [selectedItemId, setSelectedItemId] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [condition, setCondition] = useState<ReturnCondition>("RESELLABLE");
  const [restocked, setRestocked] = useState(true);
  const [refundAmountBdt, setRefundAmountBdt] = useState(0);
  const [reason, setReason] = useState("");
  const [adminNote, setAdminNote] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const fetchReturns = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/returns");
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Failed to load returns", "error");
        return;
      }
      setReturns(data.returns ?? []);
      setDeliveredOrders(data.deliveredOrders ?? []);
    } catch {
      showToast("Network error loading returns", "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchReturns();
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchReturns]);

  const activeOrder = deliveredOrders.find((o) => o.id === orderId) ?? null;

  async function handleCreateReturn(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!orderId || !selectedItemId) {
      showToast("Select a delivered order and item.", "error");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/returns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId,
          reason,
          condition,
          refundAmountBdt: Number(refundAmountBdt) || 0,
          restocked: condition === "RESELLABLE" ? restocked : false,
          adminNote: adminNote.trim() || undefined,
          items: [{ orderItemId: selectedItemId, quantity: Number(quantity) || 1 }],
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Failed to process return", "error");
        return;
      }
      showToast(
        condition === "RESELLABLE" && restocked
          ? "Return processed and stock restocked!"
          : "Return processed and recorded as write-off!",
        "success"
      );
      setOrderId("");
      setSelectedItemId("");
      setQuantity(1);
      setRefundAmountBdt(0);
      setReason("");
      setAdminNote("");
      await fetchReturns();
    } catch {
      showToast("Network error processing return", "error");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleUpdateStatus(id: string, status: ReturnStatus) {
    try {
      const res = await fetch(`/api/admin/returns/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) {
        const d = await res.json();
        showToast(d.error || "Failed to update return", "error");
        return;
      }
      showToast(`Return marked ${RETURN_STATUS_LABELS[status]}`, "success");
      await fetchReturns();
    } catch {
      showToast("Network error updating return", "error");
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
          Product Returns
        </h1>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          Process full or partial returns. Resellable items can auto-restock;
          defective/damaged items are logged as P&amp;L write-offs.
        </p>
      </div>

      {/* Create Return Form */}
      <form
        onSubmit={handleCreateReturn}
        className="space-y-4 rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900"
      >
        <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
          Process New Return
        </h2>

        <div className="grid min-w-0 gap-3 sm:grid-cols-3">
          <label className="block min-w-0 space-y-1 text-xs">
            <span className="font-semibold text-zinc-700 dark:text-zinc-300">Delivered Order *</span>
            <select
              required
              value={orderId}
              onChange={(e) => {
                const nextId = e.target.value;
                setOrderId(nextId);
                const ord = deliveredOrders.find((o) => o.id === nextId);
                setSelectedItemId(ord?.items[0]?.id ?? "");
                setRefundAmountBdt(ord?.items[0]?.unitPriceBdt ?? 0);
              }}
              className="w-full min-w-0 truncate rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs dark:border-zinc-700 dark:bg-zinc-900"
            >
              <option value="">Select order...</option>
              {deliveredOrders.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.orderNumber} — {o.customerName} ({o.customerPhone})
                </option>
              ))}
            </select>
          </label>

          <label className="block min-w-0 space-y-1 text-xs">
            <span className="font-semibold text-zinc-700 dark:text-zinc-300">Order Item *</span>
            <select
              required
              disabled={!activeOrder}
              value={selectedItemId}
              onChange={(e) => {
                setSelectedItemId(e.target.value);
                const it = activeOrder?.items.find((i) => i.id === e.target.value);
                if (it) setRefundAmountBdt(it.unitPriceBdt * quantity);
              }}
              className="w-full min-w-0 truncate rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900"
            >
              <option value="">Select item...</option>
              {activeOrder?.items.map((it) => (
                <option key={it.id} value={it.id}>
                  {it.productTitle} — {it.variantLabel} (Max {it.quantity})
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-zinc-700 dark:text-zinc-300">Quantity</span>
            <input
              type="number"
              min={1}
              value={quantity}
              onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))}
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 font-mono text-xs dark:border-zinc-700"
            />
          </label>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-zinc-700 dark:text-zinc-300">Condition *</span>
            <select
              value={condition}
              onChange={(e) => {
                const c = e.target.value as ReturnCondition;
                setCondition(c);
                setRestocked(c === "RESELLABLE");
              }}
              className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs dark:border-zinc-700 dark:bg-zinc-900"
            >
              <option value="RESELLABLE">Resellable (Auto-Restock)</option>
              <option value="DEFECTIVE">Defective (Write-off)</option>
              <option value="DAMAGED">Damaged (Write-off)</option>
            </select>
          </label>

          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-zinc-700 dark:text-zinc-300">Refund Amount (BDT)</span>
            <input
              type="number"
              min={0}
              value={refundAmountBdt}
              onChange={(e) => setRefundAmountBdt(Number(e.target.value))}
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 font-mono text-xs dark:border-zinc-700"
            />
          </label>

          <div className="flex items-end pb-1.5">
            {condition === "RESELLABLE" && (
              <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-zinc-800 dark:text-zinc-200">
                <input
                  type="checkbox"
                  checked={restocked}
                  onChange={(e) => setRestocked(e.target.checked)}
                  className="h-4 w-4 rounded border-zinc-300 accent-emerald-600 dark:border-zinc-700"
                />
                Restock variant &amp; restore serial to IN_STOCK
              </label>
            )}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-zinc-700 dark:text-zinc-300">Reason *</span>
            <input
              type="text"
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g., Changed mind, screen defect, courier damage..."
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-xs dark:border-zinc-700"
            />
          </label>
          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-zinc-700 dark:text-zinc-300">Admin Note</span>
            <input
              type="text"
              value={adminNote}
              onChange={(e) => setAdminNote(e.target.value)}
              placeholder="Optional refund trx ID or inspection note..."
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-xs dark:border-zinc-700"
            />
          </label>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting}
            className="rounded-lg bg-zinc-900 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
          >
            {submitting ? "Processing..." : "Process Return"}
          </button>
        </div>
      </form>

      {/* Returns Table */}
      <div className="overflow-x-auto rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <table className="w-full min-w-[44rem] border-collapse text-left text-xs">
          <thead className="border-b border-zinc-200 bg-zinc-50 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:border-zinc-800 dark:bg-zinc-800/60 dark:text-zinc-400">
            <tr>
              <th className="px-4 py-3">Order</th>
              <th className="px-4 py-3">Items</th>
              <th className="px-4 py-3">Condition</th>
              <th className="px-4 py-3">Refund</th>
              <th className="px-4 py-3">Reason</th>
              <th className="px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {loading ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-zinc-500 dark:text-zinc-400">
                  Loading returns...
                </td>
              </tr>
            ) : returns.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-zinc-500 dark:text-zinc-400">
                  No returns logged yet.
                </td>
              </tr>
            ) : (
              returns.map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-3">
                    <p className="font-mono font-bold text-zinc-900 dark:text-zinc-100">
                      {r.order.orderNumber}
                    </p>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                      {r.order.customerName}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-zinc-700 dark:text-zinc-300">
                    {r.items.map((it) => (
                      <div key={it.id}>
                        {it.orderItem.productTitle} (x{it.quantity})
                      </div>
                    ))}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                        r.condition === "RESELLABLE"
                          ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-300"
                          : "border-red-200 bg-red-50 text-red-800 dark:border-red-800/60 dark:bg-red-950/50 dark:text-red-300"
                      }`}
                    >
                      {RETURN_CONDITION_LABELS[r.condition]}
                    </span>
                    {r.restocked && (
                      <span className="ml-1 text-[10px] font-medium text-emerald-700 dark:text-emerald-400">
                        Restocked
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 font-mono font-semibold text-zinc-900 dark:text-zinc-100">
                    {formatBdt(r.refundAmountBdt)}
                  </td>
                  <td className="px-4 py-3 text-zinc-600 dark:text-zinc-400">{r.reason}</td>
                  <td className="px-4 py-3">
                    <select
                      value={r.status}
                      onChange={(e) =>
                        handleUpdateStatus(r.id, e.target.value as ReturnStatus)
                      }
                      className="rounded-lg border border-zinc-300 bg-white px-2 py-1 text-xs dark:border-zinc-700 dark:bg-zinc-900"
                    >
                      {(Object.keys(RETURN_STATUS_LABELS) as ReturnStatus[]).map(
                        (st) => (
                          <option key={st} value={st}>
                            {RETURN_STATUS_LABELS[st]}
                          </option>
                        )
                      )}
                    </select>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
