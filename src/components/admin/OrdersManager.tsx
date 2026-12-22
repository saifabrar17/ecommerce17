"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import type {
  ItemFulfillmentMode,
  OrderSource,
  OrderStatus,
  OrderType,
  PaymentStatus,
} from "@prisma/client";
import { formatBdt } from "@/lib/admin-utils";
import {
  ORDER_SOURCE_LABELS,
  ORDER_STATUS_CLASSES,
  ORDER_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
  PRE_BOOK_PIPELINE_ORDER,
} from "@/lib/order-utils";
import { useToast } from "@/components/admin/ToastProvider";

interface OrderListItem {
  id: string;
  orderNumber: string;
  source: OrderSource;
  customerName: string;
  customerPhone: string;
  district: string;
  orderType: OrderType;
  grandTotal: number;
  paymentStatus: PaymentStatus;
  status: OrderStatus;
  createdAt: string;
  items: Array<{
    id: string;
    quantity: number;
    productTitle: string;
    variantLabel: string;
    itemFulfillmentMode: ItemFulfillmentMode;
    variant: { requiresSerial: boolean };
    inventoryUnits: Array<{ id: string; imeiOrSerial: string }>;
  }>;
}

interface OrderDetailPayload {
  order: {
    id: string;
    orderNumber: string;
    source: OrderSource;
    customerName: string;
    customerPhone: string;
    division: string;
    district: string;
    address: string;
    note: string | null;
    adminNote: string | null;
    orderType: OrderType;
    subtotal: number;
    deliveryFee: number;
    discountTotal: number;
    grandTotal: number;
    paidAmount: number;
    paymentStatus: PaymentStatus;
    status: OrderStatus;
    createdAt: string;
    items: Array<{
      id: string;
      variantId: string;
      quantity: number;
      productTitle: string;
      variantLabel: string;
      sku: string;
      unitPriceBdt: number;
      unitLandedCostBdt: number;
      itemFulfillmentMode: ItemFulfillmentMode;
      variant: {
        id: string;
        stockQty: number;
        requiresSerial: boolean;
        warrantyMonths: number;
      };
      inventoryUnits: Array<{
        id: string;
        imeiOrSerial: string;
        status: string;
        warrantyStartsAt: string | null;
        warrantyEndsAt: string | null;
      }>;
    }>;
  };
  phoneHistory: {
    totalPrevious: number;
    deliveredCount: number;
    cancelledCount: number;
    returnedCount: number;
    recentOrders: Array<{
      id: string;
      orderNumber: string;
      status: OrderStatus;
      grandTotal: number;
      createdAt: string;
    }>;
  };
  availableUnits: Array<{
    id: string;
    variantId: string;
    imeiOrSerial: string;
  }>;
}

const TABS = [
  { id: "pending", label: "Pending Confirmation" },
  { id: "in_stock_active", label: "In-Stock Active" },
  { id: "pre_book", label: "Pre-Book Pipeline" },
  { id: "delivered", label: "Delivered" },
  { id: "returned", label: "Returned" },
  { id: "cancelled", label: "Cancelled" },
  { id: "all", label: "All" },
] as const;

export function OrdersManager() {
  const { showToast } = useToast();
  const [tab, setTab] = useState<string>("pending");
  const [source, setSource] = useState<string>("");
  const [search, setSearch] = useState("");
  const [orders, setOrders] = useState<OrderListItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkStatus, setBulkStatus] = useState<string>("ARRIVED_BD");
  const [bulkSaving, setBulkSaving] = useState(false);

  const [activeOrderId, setActiveOrderId] = useState<string | null>(null);
  const [detail, setDetail] = useState<OrderDetailPayload | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  // Editable fields in detail panel
  const [deliveryFee, setDeliveryFee] = useState(0);
  const [discountTotal, setDiscountTotal] = useState(0);
  const [paidAmount, setPaidAmount] = useState(0);
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>("UNPAID");
  const [note, setNote] = useState("");
  const [adminNote, setAdminNote] = useState("");
  const [serialDraft, setSerialDraft] = useState<Record<string, string[]>>({});

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ tab });
      if (source) params.set("source", source);
      if (search.trim()) params.set("q", search.trim());
      const res = await fetch(`/api/admin/orders?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Failed to load orders", "error");
        return;
      }
      setOrders(data.orders ?? []);
      setSelectedIds([]);
    } catch {
      showToast("Network error loading orders", "error");
    } finally {
      setLoading(false);
    }
  }, [tab, source, search, showToast]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchOrders();
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchOrders]);

  const openOrderDetail = useCallback(
    async (orderId: string) => {
      setActiveOrderId(orderId);
      setDetailLoading(true);
      setDetail(null);
      try {
        const res = await fetch(`/api/admin/orders/${orderId}`);
        const data: OrderDetailPayload & { error?: string } = await res.json();
        if (!res.ok) {
          showToast(data.error || "Failed to load order details", "error");
          setActiveOrderId(null);
          return;
        }
        setDetail(data);
        setDeliveryFee(data.order.deliveryFee);
        setDiscountTotal(data.order.discountTotal);
        setPaidAmount(data.order.paidAmount);
        setPaymentStatus(data.order.paymentStatus);
        setNote(data.order.note ?? "");
        setAdminNote(data.order.adminNote ?? "");
        const drafts: Record<string, string[]> = {};
        for (const item of data.order.items) {
          drafts[item.id] = item.inventoryUnits.map((u) => u.id);
        }
        setSerialDraft(drafts);
      } catch {
        showToast("Network error loading order detail", "error");
      } finally {
        setDetailLoading(false);
      }
    },
    [showToast]
  );

  async function handleSaveOrder(nextStatus?: OrderStatus) {
    if (!detail) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/orders/${detail.order.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          deliveryFee: Number(deliveryFee) || 0,
          discountTotal: Number(discountTotal) || 0,
          paidAmount: Number(paidAmount) || 0,
          paymentStatus,
          note: note.trim() || null,
          adminNote: adminNote.trim() || null,
          ...(nextStatus ? { status: nextStatus } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Failed to update order", "error");
        return;
      }
      showToast(
        nextStatus
          ? `Order updated to ${ORDER_STATUS_LABELS[nextStatus]}`
          : "Order details saved",
        "success"
      );
      await openOrderDetail(detail.order.id);
      await fetchOrders();
    } catch {
      showToast("Network error updating order", "error");
    } finally {
      setSaving(false);
    }
  }

  async function handleAssignSerials(orderItemId: string) {
    if (!detail) return;
    const unitIds = serialDraft[orderItemId] ?? [];
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/orders/${detail.order.id}/assign-serials`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderItemId, unitIds }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Failed to assign IMEI/serials", "error");
        return;
      }
      showToast("IMEI/serial units assigned", "success");
      await openOrderDetail(detail.order.id);
      await fetchOrders();
    } catch {
      showToast("Network error assigning serials", "error");
    } finally {
      setSaving(false);
    }
  }

  async function handleBulkUpdate() {
    if (selectedIds.length === 0) return;
    setBulkSaving(true);
    try {
      const res = await fetch("/api/admin/orders/bulk-status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderIds: selectedIds, status: bulkStatus }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Bulk update failed", "error");
        return;
      }
      showToast(`Updated ${data.updatedCount} order(s) to ${ORDER_STATUS_LABELS[bulkStatus as OrderStatus]}`, "success");
      await fetchOrders();
    } catch {
      showToast("Network error in bulk update", "error");
    } finally {
      setBulkSaving(false);
    }
  }

  function toggleSelect(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  function toggleSerialSelection(orderItemId: string, unitId: string, maxQty: number) {
    setSerialDraft((prev) => {
      const current = prev[orderItemId] ?? [];
      if (current.includes(unitId)) {
        return { ...prev, [orderItemId]: current.filter((x) => x !== unitId) };
      }
      if (current.length >= maxQty) {
        return prev;
      }
      return { ...prev, [orderItemId]: [...current, unitId] };
    });
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
            Orders &amp; Pre-Book Pipeline
          </h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Confirm online &amp; offline orders, assign IMEI/serials, and advance
            China air-cargo pre-book batches.
          </p>
        </div>

        <Link
          href="/admin/orders/new"
          className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
        >
          + Create Offline Order
        </Link>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-zinc-200 pb-3 dark:border-zinc-800">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              tab === t.id
                ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                : "bg-white text-zinc-700 border border-zinc-200 hover:bg-zinc-100 dark:bg-zinc-900 dark:text-zinc-300 dark:border-zinc-800 dark:hover:bg-zinc-800"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Filters & Bulk Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search order #, phone, name..."
            className="w-full min-w-0 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs outline-none focus:border-zinc-900 sm:w-60 dark:border-zinc-700 dark:bg-zinc-900 dark:focus:border-zinc-400"
          />
          <select
            value={source}
            onChange={(e) => setSource(e.target.value)}
            className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs outline-none focus:border-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:focus:border-zinc-400"
          >
            <option value="">All Sources</option>
            <option value="WEBSITE">Website</option>
            <option value="FACEBOOK">Facebook</option>
            <option value="WHATSAPP">WhatsApp</option>
            <option value="WALK_IN">Walk-in</option>
          </select>
        </div>

        {tab === "pre_book" && selectedIds.length > 0 && (
          <div className="flex items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 dark:border-indigo-800/60 dark:bg-indigo-950/50">
            <span className="text-xs font-semibold text-indigo-900">
              {selectedIds.length} selected
            </span>
            <select
              value={bulkStatus}
              onChange={(e) => setBulkStatus(e.target.value)}
              className="rounded-lg border border-indigo-300 bg-white px-2 py-1 text-xs outline-none dark:bg-zinc-900"
            >
              <option value="SOURCING_CHINA">Sourcing in China</option>
              <option value="IN_TRANSIT">In Transit</option>
              <option value="ARRIVED_BD">Arrived in BD</option>
              <option value="PACKED">Packed</option>
            </select>
            <button
              type="button"
              disabled={bulkSaving}
              onClick={handleBulkUpdate}
              className="rounded-lg bg-indigo-700 px-3 py-1 text-xs font-semibold text-white hover:bg-indigo-800 disabled:opacity-60"
            >
              {bulkSaving ? "Updating..." : "Apply Batch Update"}
            </button>
          </div>
        )}
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <table className="w-full min-w-[48rem] border-collapse text-left text-xs">
          <thead className="border-b border-zinc-200 bg-zinc-50 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:border-zinc-800 dark:bg-zinc-800/60 dark:text-zinc-400">
            <tr>
              {tab === "pre_book" && <th className="w-10 px-3 py-3">Sel</th>}
              <th className="px-4 py-3">Order</th>
              <th className="px-4 py-3">Customer</th>
              <th className="px-4 py-3">Source / Type</th>
              <th className="px-4 py-3">Items</th>
              <th className="px-4 py-3">Total</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {loading ? (
              <tr>
                <td colSpan={tab === "pre_book" ? 8 : 7} className="px-4 py-10 text-center text-zinc-500 dark:text-zinc-400">
                  Loading orders...
                </td>
              </tr>
            ) : orders.length === 0 ? (
              <tr>
                <td colSpan={tab === "pre_book" ? 8 : 7} className="px-4 py-10 text-center text-zinc-500 dark:text-zinc-400">
                  No orders found in this view.
                </td>
              </tr>
            ) : (
              orders.map((order) => (
                <tr key={order.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800">
                  {tab === "pre_book" && (
                    <td className="px-3 py-3">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(order.id)}
                        onChange={() => toggleSelect(order.id)}
                        className="h-4 w-4 rounded border-zinc-300 accent-zinc-900 dark:border-zinc-700"
                      />
                    </td>
                  )}
                  <td className="px-4 py-3">
                    <p className="font-mono font-bold text-zinc-900 dark:text-zinc-100">
                      {order.orderNumber}
                    </p>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                      {new Date(order.createdAt).toLocaleDateString("en-GB", {
                        day: "numeric",
                        month: "short",
                      })}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-zinc-900 dark:text-zinc-100">{order.customerName}</p>
                    <p className="font-mono text-[11px] text-zinc-600 dark:text-zinc-400">
                      {order.customerPhone}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-zinc-800 dark:text-zinc-200">
                      {ORDER_SOURCE_LABELS[order.source]}
                    </p>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400">{order.orderType}</p>
                  </td>
                  <td className="px-4 py-3 text-zinc-700 dark:text-zinc-300">
                    {order.items.reduce((s, i) => s + i.quantity, 0)} unit(s)
                    {order.items.some((i) => i.variant.requiresSerial) && (
                      <span className="ml-1.5 rounded bg-zinc-100 px-1.5 py-0.5 text-[10px] font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
                        Serial
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 font-mono font-bold text-zinc-900 dark:text-zinc-100">
                    {formatBdt(order.grandTotal)}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-block rounded-full border px-2 py-0.5 text-[11px] font-semibold ${ORDER_STATUS_CLASSES[order.status]}`}
                    >
                      {ORDER_STATUS_LABELS[order.status]}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center justify-end gap-1.5">
                      <a
                        href={`/api/orders/${encodeURIComponent(order.orderNumber)}/invoice`}
                        className="rounded-lg border border-zinc-300 bg-white px-2.5 py-1 text-xs font-semibold text-zinc-800 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                        title="Download PDF Invoice"
                      >
                        Invoice
                      </a>
                      <button
                        type="button"
                        onClick={() => openOrderDetail(order.id)}
                        className="rounded-lg border border-zinc-300 bg-white px-2.5 py-1 text-xs font-semibold text-zinc-800 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                      >
                        Manage
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Order Detail Modal */}
      {activeOrderId && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-4 sm:p-6"
          onClick={(e) => {
            if (e.target === e.currentTarget) setActiveOrderId(null);
          }}
        >
          <div className="w-full max-w-4xl rounded-2xl border border-zinc-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-4 dark:border-zinc-800">
              <div>
                <h2 className="font-mono text-lg font-bold text-zinc-900 dark:text-zinc-100">
                  {detail ? detail.order.orderNumber : "Loading..."}
                </h2>
                {detail && (
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    {ORDER_SOURCE_LABELS[detail.order.source]} &middot;{" "}
                    {detail.order.orderType} &middot;{" "}
                    {ORDER_STATUS_LABELS[detail.order.status]}
                  </p>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {detail && (
                  <>
                    <a
                      href={`/api/orders/${encodeURIComponent(detail.order.orderNumber)}/invoice?inline=1`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-lg border border-zinc-300 bg-white px-3 py-1 text-xs font-semibold text-zinc-800 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                    >
                      Print / Preview
                    </a>
                    <a
                      href={`/api/orders/${encodeURIComponent(detail.order.orderNumber)}/invoice`}
                      className="rounded-lg bg-zinc-900 px-3 py-1 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
                    >
                      Download Invoice
                    </a>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setActiveOrderId(null)}
                  className="rounded-lg border border-zinc-200 px-3 py-1 text-xs font-semibold text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800"
                >
                  Close &times;
                </button>
              </div>
            </div>

            {detailLoading || !detail ? (
              <div className="p-8 text-center text-sm text-zinc-500 dark:text-zinc-400">
                Loading order details...
              </div>
            ) : (
              <div className="space-y-6 p-5">
                {/* Customer Info + Phone History Badge */}
                <div className="grid gap-4 rounded-xl border border-zinc-200 bg-zinc-50 p-4 sm:grid-cols-2 dark:border-zinc-800 dark:bg-zinc-800/60">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                      Customer
                    </p>
                    <p className="mt-1 text-sm font-bold text-zinc-900 dark:text-zinc-100">
                      {detail.order.customerName}
                    </p>
                    <p className="font-mono text-sm text-zinc-800 dark:text-zinc-200">
                      {detail.order.customerPhone}
                    </p>
                    <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
                      {detail.order.address}, {detail.order.district},{" "}
                      {detail.order.division}
                    </p>
                  </div>
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                      Customer Phone History
                    </p>
                    {detail.phoneHistory.totalPrevious === 0 ? (
                      <span className="inline-block rounded-full border border-zinc-200 bg-white px-2.5 py-1 text-xs font-medium text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
                        First order from this phone number
                      </span>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        <span className="rounded-full border border-zinc-200 bg-white px-2.5 py-0.5 text-xs font-semibold text-zinc-800 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200">
                          {detail.phoneHistory.totalPrevious} previous
                        </span>
                        <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-300">
                          {detail.phoneHistory.deliveredCount} Delivered
                        </span>
                        <span className="rounded-full border border-red-200 bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-800 dark:border-red-800/60 dark:bg-red-950/50 dark:text-red-300">
                          {detail.phoneHistory.cancelledCount} Cancelled
                        </span>
                        {detail.phoneHistory.returnedCount > 0 && (
                          <span className="rounded-full border border-orange-200 bg-orange-50 px-2.5 py-0.5 text-xs font-semibold text-orange-800 dark:border-orange-800/60 dark:bg-orange-950/50 dark:text-orange-300">
                            {detail.phoneHistory.returnedCount} Returned
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Items & IMEI/Serial Assignment */}
                <div className="space-y-3">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    Order Items &amp; Serial Assignment
                  </h3>
                  {detail.order.items.map((item) => {
                    const availableForVariant = detail.availableUnits.filter(
                      (u) => u.variantId === item.variantId
                    );
                    const combinedOptions = [
                      ...item.inventoryUnits.map((u) => ({
                        id: u.id,
                        imeiOrSerial: u.imeiOrSerial,
                        assigned: true,
                      })),
                      ...availableForVariant.map((u) => ({
                        id: u.id,
                        imeiOrSerial: u.imeiOrSerial,
                        assigned: false,
                      })),
                    ];
                    const selected = serialDraft[item.id] ?? [];

                    return (
                      <div
                        key={item.id}
                        className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                              {item.productTitle} — {item.variantLabel}
                            </p>
                            <p className="text-xs text-zinc-500 dark:text-zinc-400">
                              SKU: <span className="font-mono">{item.sku}</span> &middot;{" "}
                              {item.itemFulfillmentMode} &middot; Qty{" "}
                              <strong>{item.quantity}</strong> &middot; Current Stock:{" "}
                              <strong>{item.variant.stockQty}</strong>
                            </p>
                          </div>
                          <div className="text-right font-mono text-xs">
                            <p className="font-bold text-zinc-900 dark:text-zinc-100">
                              {formatBdt(item.unitPriceBdt * item.quantity)}
                            </p>
                            <p className="text-zinc-500 dark:text-zinc-400">
                              Cost: {formatBdt(item.unitLandedCostBdt)}/unit
                            </p>
                          </div>
                        </div>

                        {item.variant.requiresSerial && (
                          <div className="mt-3 rounded-lg border border-zinc-100 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-800/60">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <p className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                                IMEI / Serial Numbers ({item.inventoryUnits.length}/
                                {item.quantity} assigned)
                              </p>
                              {detail.order.status !== "DELIVERED" && (
                                <button
                                  type="button"
                                  disabled={saving}
                                  onClick={() => handleAssignSerials(item.id)}
                                  className="rounded-md bg-zinc-900 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-zinc-800 disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
                                >
                                  Save Serials
                                </button>
                              )}
                            </div>

                            {combinedOptions.length === 0 ? (
                              <p className="mt-2 text-xs text-amber-700 dark:text-amber-400">
                                No IN_STOCK IMEI/serial units available for this
                                variant. Register units in Purchases first.
                              </p>
                            ) : (
                              <div className="mt-2 flex flex-wrap gap-2">
                                {combinedOptions.map((unit) => {
                                  const checked = selected.includes(unit.id);
                                  return (
                                    <label
                                      key={unit.id}
                                      className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono text-xs ${
                                        checked
                                          ? "border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900"
                                          : "border-zinc-300 bg-white text-zinc-800 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                                      }`}
                                    >
                                      <input
                                        type="checkbox"
                                        disabled={detail.order.status === "DELIVERED"}
                                        checked={checked}
                                        onChange={() =>
                                          toggleSerialSelection(
                                            item.id,
                                            unit.id,
                                            item.quantity
                                          )
                                        }
                                        className="sr-only"
                                      />
                                      {unit.imeiOrSerial}
                                    </label>
                                  );
                                })}
                              </div>
                            )}

                            {detail.order.status === "DELIVERED" &&
                              item.inventoryUnits.some((u) => u.warrantyEndsAt) && (
                                <p className="mt-2 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                                  Warranty active until{" "}
                                  {new Date(
                                    item.inventoryUnits[0].warrantyEndsAt!
                                  ).toLocaleDateString("en-GB")}
                                </p>
                              )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Financials & Notes */}
                <div className="grid gap-3 rounded-xl border border-zinc-200 bg-white p-4 sm:grid-cols-4 dark:border-zinc-800 dark:bg-zinc-900">
                  <label className="block space-y-1 text-xs">
                    <span className="font-semibold text-zinc-700 dark:text-zinc-300">Delivery Fee</span>
                    <input
                      type="number"
                      min={0}
                      value={deliveryFee}
                      onChange={(e) => setDeliveryFee(Number(e.target.value))}
                      className="w-full rounded-lg border border-zinc-300 px-2.5 py-1.5 font-mono text-xs dark:border-zinc-700"
                    />
                  </label>
                  <label className="block space-y-1 text-xs">
                    <span className="font-semibold text-zinc-700 dark:text-zinc-300">Discount</span>
                    <input
                      type="number"
                      min={0}
                      value={discountTotal}
                      onChange={(e) => setDiscountTotal(Number(e.target.value))}
                      className="w-full rounded-lg border border-zinc-300 px-2.5 py-1.5 font-mono text-xs dark:border-zinc-700"
                    />
                  </label>
                  <label className="block space-y-1 text-xs">
                    <span className="font-semibold text-zinc-700 dark:text-zinc-300">Paid Amount</span>
                    <input
                      type="number"
                      min={0}
                      value={paidAmount}
                      onChange={(e) => setPaidAmount(Number(e.target.value))}
                      className="w-full rounded-lg border border-zinc-300 px-2.5 py-1.5 font-mono text-xs dark:border-zinc-700"
                    />
                  </label>
                  <label className="block space-y-1 text-xs">
                    <span className="font-semibold text-zinc-700 dark:text-zinc-300">Payment Status</span>
                    <select
                      value={paymentStatus}
                      onChange={(e) =>
                        setPaymentStatus(e.target.value as PaymentStatus)
                      }
                      className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs dark:border-zinc-700 dark:bg-zinc-900"
                    >
                      {(Object.keys(PAYMENT_STATUS_LABELS) as PaymentStatus[]).map(
                        (ps) => (
                          <option key={ps} value={ps}>
                            {PAYMENT_STATUS_LABELS[ps]}
                          </option>
                        )
                      )}
                    </select>
                  </label>

                  <label className="block space-y-1 text-xs sm:col-span-2">
                    <span className="font-semibold text-zinc-700 dark:text-zinc-300">Customer Note</span>
                    <textarea
                      rows={2}
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      className="w-full rounded-lg border border-zinc-300 px-2.5 py-1.5 text-xs dark:border-zinc-700"
                    />
                  </label>
                  <label className="block space-y-1 text-xs sm:col-span-2">
                    <span className="font-semibold text-zinc-700 dark:text-zinc-300">Admin Note</span>
                    <textarea
                      rows={2}
                      value={adminNote}
                      onChange={(e) => setAdminNote(e.target.value)}
                      placeholder="Call confirmation notes, batch code..."
                      className="w-full rounded-lg border border-zinc-300 px-2.5 py-1.5 text-xs dark:border-zinc-700"
                    />
                  </label>
                </div>

                {/* Status Actions */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-200 pt-4 dark:border-zinc-800">
                  <div className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                    Computed Total:{" "}
                    <span className="font-mono">
                      {formatBdt(
                        Math.max(
                          0,
                          detail.order.subtotal +
                            (Number(deliveryFee) || 0) -
                            (Number(discountTotal) || 0)
                        )
                      )}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleSaveOrder()}
                      className="rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-800 hover:bg-zinc-50 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                    >
                      Save Changes
                    </button>

                    {detail.order.status === "PENDING_CONFIRMATION" && (
                      <>
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => handleSaveOrder("CONFIRMED")}
                          className="rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                        >
                          Confirm Order &amp; Deduct Stock
                        </button>
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => handleSaveOrder("CANCELLED")}
                          className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-60 dark:border-red-800/60 dark:bg-red-950/50 dark:text-red-400"
                        >
                          Cancel Order
                        </button>
                      </>
                    )}

                    {detail.order.status !== "PENDING_CONFIRMATION" &&
                      detail.order.status !== "DELIVERED" &&
                      detail.order.status !== "CANCELLED" &&
                      detail.order.status !== "RETURNED" && (
                        <>
                          {PRE_BOOK_PIPELINE_ORDER.filter(
                            (st) => st !== detail.order.status && st !== "CONFIRMED"
                          ).map((st) => (
                            <button
                              key={st}
                              type="button"
                              disabled={saving}
                              onClick={() => handleSaveOrder(st)}
                              className={`rounded-lg px-3 py-2 text-xs font-semibold transition disabled:opacity-60 ${
                                st === "DELIVERED"
                                  ? "bg-emerald-600 text-white hover:bg-emerald-700"
                                  : "bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
                              }`}
                            >
                              {ORDER_STATUS_LABELS[st]}
                            </button>
                          ))}
                        </>
                      )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
