"use client";

import { useMemo, useState } from "react";
import { formatBdt } from "@/lib/admin-utils";
import { AdminModal } from "@/components/admin/AdminModal";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { useToast } from "@/components/admin/ToastProvider";

export interface VariantOption {
  id: string;
  sku: string;
  label: string;
  requiresSerial: boolean;
  stockQty: number;
  product: { id: string; name: string };
}

export interface PurchaseItemRow {
  id: string;
  variantId: string;
  quantity: number;
  unitCostRmb: string;
  unitLandedCostBdt: number;
  variant: VariantOption;
  inventoryUnits: Array<{
    id: string;
    imeiOrSerial: string;
    status: string;
  }>;
}

export interface PurchaseOrderRow {
  id: string;
  purchaseNumber: string;
  supplierName: string;
  purchaseDate: string;
  exchangeRate: string;
  shippingCostBdt: number;
  customsOtherBdt: number;
  totalCostBdt: number;
  status: "ORDERED" | "IN_TRANSIT" | "RECEIVED" | "CANCELLED";
  notes: string | null;
  items: PurchaseItemRow[];
}

interface PurchasesManagerProps {
  initialPurchases: PurchaseOrderRow[];
  variants: VariantOption[];
}

interface DraftItem {
  variantId: string;
  quantity: string;
  unitCostRmb: string;
}

const STATUS_BADGE: Record<PurchaseOrderRow["status"], string> = {
  ORDERED: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
  IN_TRANSIT: "bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300",
  RECEIVED: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300",
  CANCELLED: "bg-red-100 text-red-700 dark:bg-red-900/50 dark:text-red-400",
};

function generatePoNumber() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const rand = String(Math.floor(1000 + Math.random() * 9000));
  return `PO-${y}${m}${d}-${rand}`;
}

export function PurchasesManager({
  initialPurchases,
  variants,
}: PurchasesManagerProps) {
  const toast = useToast();
  const [purchases, setPurchases] = useState<PurchaseOrderRow[]>(initialPurchases);
  const [selectedId, setSelectedId] = useState<string>(initialPurchases[0]?.id ?? "");

  // Create / Edit modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [purchaseNumber, setPurchaseNumber] = useState(generatePoNumber);
  const [supplierName, setSupplierName] = useState("");
  const [purchaseDate, setPurchaseDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [exchangeRate, setExchangeRate] = useState("17.50");
  const [shippingCostBdt, setShippingCostBdt] = useState("0");
  const [customsOtherBdt, setCustomsOtherBdt] = useState("0");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<DraftItem[]>([
    {
      variantId: variants[0]?.id ?? "",
      quantity: "1",
      unitCostRmb: "0",
    },
  ]);

  // Serial registration input per purchaseItemId
  const [serialInputs, setSerialInputs] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [savingSerialsFor, setSavingSerialsFor] = useState<string | null>(null);
  const [receiveTarget, setReceiveTarget] = useState<PurchaseOrderRow | null>(null);
  const [receiving, setReceiving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<PurchaseOrderRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  const selectedPurchase = useMemo(
    () => purchases.find((p) => p.id === selectedId) ?? null,
    [purchases, selectedId]
  );

  const draftSummary = useMemo(() => {
    const rate = Number(exchangeRate) || 0;
    const ship = Number(shippingCostBdt) || 0;
    const customs = Number(customsOtherBdt) || 0;
    const rmbSubtotal = items.reduce((sum, it) => {
      const q = Number(it.quantity) || 0;
      const c = Number(it.unitCostRmb) || 0;
      return sum + q * c;
    }, 0);
    const totalBdt = Math.round(rmbSubtotal * rate + ship + customs);
    return { rmbSubtotal, totalBdt };
  }, [items, exchangeRate, shippingCostBdt, customsOtherBdt]);

  async function refreshPurchases(nextSelectedId?: string) {
    const res = await fetch("/api/admin/purchases");
    const data = await res.json();
    if (res.ok && Array.isArray(data.purchases)) {
      setPurchases(data.purchases);
      if (nextSelectedId) {
        setSelectedId(nextSelectedId);
      } else if (!data.purchases.some((p: PurchaseOrderRow) => p.id === selectedId)) {
        setSelectedId(data.purchases[0]?.id ?? "");
      }
    }
  }

  function resetPurchaseForm() {
    setEditingId(null);
    setPurchaseNumber(generatePoNumber());
    setSupplierName("");
    setPurchaseDate(new Date().toISOString().slice(0, 10));
    setExchangeRate("17.50");
    setShippingCostBdt("0");
    setCustomsOtherBdt("0");
    setNotes("");
    setItems([
      {
        variantId: variants[0]?.id ?? "",
        quantity: "1",
        unitCostRmb: "0",
      },
    ]);
  }

  function closeModal() {
    setModalOpen(false);
    resetPurchaseForm();
  }

  function openCreatePurchase() {
    resetPurchaseForm();
    setModalOpen(true);
  }

  function startEditPurchase(po: PurchaseOrderRow) {
    setEditingId(po.id);
    setPurchaseNumber(po.purchaseNumber);
    setSupplierName(po.supplierName);
    setPurchaseDate(po.purchaseDate.slice(0, 10));
    setExchangeRate(po.exchangeRate);
    setShippingCostBdt(String(po.shippingCostBdt));
    setCustomsOtherBdt(String(po.customsOtherBdt));
    setNotes(po.notes ?? "");
    setItems(
      po.items.length > 0
        ? po.items.map((item) => ({
            variantId: item.variantId,
            quantity: String(item.quantity),
            unitCostRmb: item.unitCostRmb,
          }))
        : [
            {
              variantId: variants[0]?.id ?? "",
              quantity: "1",
              unitCostRmb: "0",
            },
          ]
    );
    setModalOpen(true);
  }

  async function handleSavePurchase(e: React.FormEvent) {
    e.preventDefault();

    if (items.some((i) => !i.variantId || Number(i.quantity) < 1)) {
      toast.error("Each line item must have a valid variant and quantity >= 1.");
      return;
    }

    setSaving(true);
    try {
      const url = editingId
        ? `/api/admin/purchases/${editingId}`
        : "/api/admin/purchases";
      const method = editingId ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          purchaseNumber,
          supplierName,
          purchaseDate,
          exchangeRate: Number(exchangeRate),
          shippingCostBdt: Number(shippingCostBdt) || 0,
          customsOtherBdt: Number(customsOtherBdt) || 0,
          notes: notes || null,
          items: items.map((i) => ({
            variantId: i.variantId,
            quantity: Number(i.quantity),
            unitCostRmb: Number(i.unitCostRmb) || 0,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(
          data.error ??
            (editingId
              ? "Failed to update purchase order."
              : "Failed to create purchase order.")
        );
        return;
      }

      await refreshPurchases(data.purchase?.id);
      toast.success(
        editingId
          ? `Updated purchase order ${data.purchase?.purchaseNumber}.`
          : `Created purchase order ${data.purchase?.purchaseNumber}.`
      );
      closeModal();
    } catch {
      toast.error(
        editingId
          ? "Network error while updating purchase order."
          : "Network error while creating purchase order."
      );
    } finally {
      setSaving(false);
    }
  }

  async function updatePurchaseStatus(
    po: PurchaseOrderRow,
    nextStatus: PurchaseOrderRow["status"]
  ) {
    try {
      const res = await fetch(`/api/admin/purchases/${po.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Failed to update purchase status.");
        return;
      }
      await refreshPurchases(po.id);
      toast.success(`Purchase ${po.purchaseNumber} marked ${nextStatus}.`);
    } catch {
      toast.error("Network error while updating purchase status.");
    }
  }

  async function confirmReceive() {
    if (!receiveTarget) return;
    setReceiving(true);
    await updatePurchaseStatus(receiveTarget, "RECEIVED");
    setReceiving(false);
    setReceiveTarget(null);
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/admin/purchases/${deleteTarget.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Failed to delete purchase order.");
      } else {
        toast.success(`Deleted purchase order ${deleteTarget.purchaseNumber}.`);
        await refreshPurchases();
      }
    } catch {
      toast.error("Network error while deleting purchase order.");
    } finally {
      setDeleting(false);
      setDeleteTarget(null);
    }
  }

  async function handleRegisterSerials(poId: string, itemId: string) {
    const raw = serialInputs[itemId] ?? "";
    const serials = raw
      .split(/[\n,]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    if (serials.length === 0) {
      toast.error("Enter at least one IMEI or serial number.");
      return;
    }

    setSavingSerialsFor(itemId);

    try {
      const res = await fetch(`/api/admin/purchases/${poId}/serials`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ purchaseItemId: itemId, serials }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Failed to register IMEI/serial numbers.");
        return;
      }

      setSerialInputs((prev) => ({ ...prev, [itemId]: "" }));
      await refreshPurchases(poId);
      toast.success(`Registered ${data.units?.length ?? serials.length} IMEI/serial unit(s).`);
    } catch {
      toast.error("Network error while registering serial numbers.");
    } finally {
      setSavingSerialsFor(null);
    }
  }

  async function handleRemoveSerial(poId: string, unitId: string) {
    try {
      const res = await fetch(
        `/api/admin/purchases/${poId}/serials?unitId=${encodeURIComponent(unitId)}`,
        { method: "DELETE" }
      );
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Failed to remove serial unit.");
        return;
      }
      await refreshPurchases(poId);
      toast.success("Removed IMEI/serial unit.");
    } catch {
      toast.error("Network error while removing serial unit.");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
            Purchases &amp; IMEI/Serial Registration
          </h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Log China/supplier purchases, receive shipments to increment variant stock
            atomically, and register individual IMEI/serial units.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreatePurchase}
          className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
        >
          + New Purchase Order
        </button>
      </div>

      {/* Purchase Order Modal */}
      <AdminModal
        open={modalOpen}
        title={
          editingId
            ? `Edit Purchase Order: ${purchaseNumber}`
            : "Log New Purchase Order"
        }
        description="Enter supplier details, RMB exchange rate, freight/customs costs, and line items."
        size="xl"
        busy={saving}
        onClose={closeModal}
      >
        <form onSubmit={handleSavePurchase} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-6">
            <div>
              <label htmlFor="po-num" className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Purchase # *
              </label>
              <input
                id="po-num"
                type="text"
                required
                value={purchaseNumber}
                onChange={(e) => setPurchaseNumber(e.target.value)}
                className="w-full rounded-lg border border-zinc-300 px-3 py-1.5 font-mono text-sm dark:border-zinc-700"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="po-supplier" className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Supplier Name *
              </label>
              <input
                id="po-supplier"
                type="text"
                required
                autoFocus
                value={supplierName}
                onChange={(e) => setSupplierName(e.target.value)}
                placeholder="e.g. Shenzhen Huaqiangbai / 1688"
                className="w-full rounded-lg border border-zinc-300 px-3 py-1.5 text-sm dark:border-zinc-700"
              />
            </div>
            <div>
              <label htmlFor="po-date" className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Date
              </label>
              <input
                id="po-date"
                type="date"
                value={purchaseDate}
                onChange={(e) => setPurchaseDate(e.target.value)}
                className="w-full rounded-lg border border-zinc-300 px-3 py-1.5 text-sm dark:border-zinc-700"
              />
            </div>
            <div>
              <label htmlFor="po-rate" className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Rate (BDT/RMB) *
              </label>
              <input
                id="po-rate"
                type="number"
                step="0.01"
                min={0.01}
                required
                value={exchangeRate}
                onChange={(e) => setExchangeRate(e.target.value)}
                className="w-full rounded-lg border border-zinc-300 px-3 py-1.5 text-sm dark:border-zinc-700"
              />
            </div>
            <div>
              <label htmlFor="po-ship" className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Shipping (BDT)
              </label>
              <input
                id="po-ship"
                type="number"
                min={0}
                value={shippingCostBdt}
                onChange={(e) => setShippingCostBdt(e.target.value)}
                className="w-full rounded-lg border border-zinc-300 px-3 py-1.5 text-sm dark:border-zinc-700"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="po-customs" className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Customs / Other (BDT)
              </label>
              <input
                id="po-customs"
                type="number"
                min={0}
                value={customsOtherBdt}
                onChange={(e) => setCustomsOtherBdt(e.target.value)}
                className="w-full rounded-lg border border-zinc-300 px-3 py-1.5 text-sm dark:border-zinc-700"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="po-notes" className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Notes
              </label>
              <input
                id="po-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Air cargo batch, tracking, or supplier invoice note"
                className="w-full rounded-lg border border-zinc-300 px-3 py-1.5 text-sm dark:border-zinc-700"
              />
            </div>
          </div>

          {/* Line items */}
          <div className="space-y-2 rounded-lg border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-800/60">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Line Items
              </span>
              <button
                type="button"
                onClick={() =>
                  setItems((prev) => [
                    ...prev,
                    { variantId: variants[0]?.id ?? "", quantity: "1", unitCostRmb: "0" },
                  ])
                }
                className="rounded border border-zinc-300 bg-white px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                + Add Item
              </button>
            </div>

            {items.map((item, idx) => (
              <div key={idx} className="grid gap-2 sm:grid-cols-12 sm:items-end">
                <div className="sm:col-span-6">
                  <label className="mb-1 block text-[11px] text-zinc-600 dark:text-zinc-400">
                    Product Variant
                  </label>
                  <select
                    value={item.variantId}
                    onChange={(e) =>
                      setItems((prev) =>
                        prev.map((it, i) =>
                          i === idx ? { ...it, variantId: e.target.value } : it
                        )
                      )
                    }
                    className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-900"
                  >
                    {variants.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.product.name} — {v.label} ({v.sku})
                        {v.requiresSerial ? " [Serial]" : ""}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[11px] text-zinc-600 dark:text-zinc-400">Qty</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={item.quantity}
                    onChange={(e) =>
                      setItems((prev) =>
                        prev.map((it, i) =>
                          i === idx ? { ...it, quantity: e.target.value } : it
                        )
                      )
                    }
                    className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-900"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="mb-1 block text-[11px] text-zinc-600 dark:text-zinc-400">
                    Unit Cost (RMB ¥)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    required
                    value={item.unitCostRmb}
                    onChange={(e) =>
                      setItems((prev) =>
                        prev.map((it, i) =>
                          i === idx ? { ...it, unitCostRmb: e.target.value } : it
                        )
                      )
                    }
                    className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-900"
                  />
                </div>
                <div className="sm:col-span-1">
                  {items.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setItems((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="w-full rounded-lg border border-red-200 bg-white px-2 py-1.5 text-xs text-red-600 hover:bg-red-50 dark:border-red-800/60 dark:bg-zinc-900 dark:text-red-400 dark:hover:bg-red-950/60"
                    >
                      &times;
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-zinc-200 pt-4 dark:border-zinc-800">
            <div className="text-sm text-zinc-600 dark:text-zinc-400">
              Subtotal:{" "}
              <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                ¥{draftSummary.rmbSubtotal.toFixed(2)}
              </span>{" "}
              &bull; Estimated Total Landed Cost:{" "}
              <span className="font-bold text-zinc-900 dark:text-zinc-100">
                {formatBdt(draftSummary.totalBdt)}
              </span>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                disabled={saving}
                onClick={closeModal}
                className="rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving || variants.length === 0}
                className="rounded-lg bg-zinc-900 px-5 py-2 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
              >
                {saving
                  ? "Saving..."
                  : editingId
                    ? "Update Purchase Order"
                    : "Create Purchase Order"}
              </button>
            </div>
          </div>
        </form>
      </AdminModal>

      {/* Purchase Orders List + Detail */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-zinc-200 bg-white shadow-xs lg:col-span-5 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="border-b border-zinc-200 px-5 py-4 dark:border-zinc-800">
            <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
              Purchase Orders ({purchases.length})
            </h2>
          </div>

          <div className="max-h-[540px] divide-y divide-zinc-100 overflow-y-auto dark:divide-zinc-800">
            {purchases.length === 0 ? (
              <div className="p-6 text-center text-sm text-zinc-500 dark:text-zinc-400">
                No purchase orders logged yet.
              </div>
            ) : (
              purchases.map((po) => {
                const active = po.id === selectedId;
                return (
                  <button
                    key={po.id}
                    type="button"
                    onClick={() => setSelectedId(po.id)}
                    className={`w-full px-4 py-3.5 text-left transition-colors ${
                      active ? "bg-zinc-100 dark:bg-zinc-800" : "hover:bg-zinc-50 dark:hover:bg-zinc-800"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                        {po.purchaseNumber}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${STATUS_BADGE[po.status]}`}
                      >
                        {po.status}
                      </span>
                    </div>
                    <div className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
                      {po.supplierName} &bull; {formatBdt(po.totalCostBdt)}
                    </div>
                    <div className="mt-0.5 text-[11px] text-zinc-400 dark:text-zinc-500">
                      {new Date(po.purchaseDate).toLocaleDateString()} &bull;{" "}
                      {po.items.length} line(s)
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </section>

        {/* Purchase Order Detail & Serial Registration */}
        <section className="rounded-xl border border-zinc-200 bg-white p-5 shadow-xs lg:col-span-7 dark:border-zinc-800 dark:bg-zinc-900">
          {selectedPurchase ? (
            <div className="space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-zinc-200 pb-4 dark:border-zinc-800">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="font-mono text-lg font-bold text-zinc-900 dark:text-zinc-100">
                      {selectedPurchase.purchaseNumber}
                    </h2>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_BADGE[selectedPurchase.status]}`}
                    >
                      {selectedPurchase.status}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
                    Supplier: {selectedPurchase.supplierName} &bull; Rate:{" "}
                    {selectedPurchase.exchangeRate} BDT/RMB
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Shipping: {formatBdt(selectedPurchase.shippingCostBdt)} &bull; Customs:{" "}
                    {formatBdt(selectedPurchase.customsOtherBdt)} &bull; Total:{" "}
                    <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                      {formatBdt(selectedPurchase.totalCostBdt)}
                    </span>
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {(selectedPurchase.status === "ORDERED" ||
                    selectedPurchase.status === "IN_TRANSIT") && (
                    <button
                      type="button"
                      onClick={() => startEditPurchase(selectedPurchase)}
                      className="rounded-lg border border-zinc-300 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                    >
                      Edit
                    </button>
                  )}
                  {selectedPurchase.status === "ORDERED" && (
                    <button
                      type="button"
                      onClick={() => updatePurchaseStatus(selectedPurchase, "IN_TRANSIT")}
                      className="rounded-lg border border-zinc-300 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                    >
                      Mark In Transit
                    </button>
                  )}
                  {(selectedPurchase.status === "ORDERED" ||
                    selectedPurchase.status === "IN_TRANSIT") && (
                    <>
                      <button
                        type="button"
                        onClick={() => setReceiveTarget(selectedPurchase)}
                        className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700"
                      >
                        Mark Received (+Stock)
                      </button>
                      <button
                        type="button"
                        onClick={() => updatePurchaseStatus(selectedPurchase, "CANCELLED")}
                        className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 dark:border-red-800/60 dark:text-red-400 dark:hover:bg-red-950/60"
                      >
                        Cancel
                      </button>
                    </>
                  )}
                  {selectedPurchase.status !== "RECEIVED" && (
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(selectedPurchase)}
                      className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 dark:border-red-800/60 dark:text-red-400 dark:hover:bg-red-950/60"
                    >
                      Delete
                    </button>
                  )}
                </div>
              </div>

              {/* Items + Serial Registration */}
              <div className="space-y-4">
                {selectedPurchase.items.map((item) => {
                  const remainingSlots = item.quantity - item.inventoryUnits.length;
                  return (
                    <div
                      key={item.id}
                      className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-4 space-y-3 dark:border-zinc-800 dark:bg-zinc-800/50"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="font-medium text-zinc-900 dark:text-zinc-100">
                            {item.variant.product.name} — {item.variant.label}
                          </div>
                          <div className="font-mono text-xs text-zinc-500 dark:text-zinc-400">
                            SKU: {item.variant.sku} &bull; Qty: {item.quantity} &bull;
                            Unit Cost: ¥{item.unitCostRmb} ({formatBdt(item.unitLandedCostBdt)}/unit)
                          </div>
                        </div>
                        {item.variant.requiresSerial && (
                          <span className="rounded bg-zinc-900 px-2 py-0.5 text-[11px] font-medium text-white dark:bg-zinc-100 dark:text-zinc-900">
                            Serials: {item.inventoryUnits.length}/{item.quantity}
                          </span>
                        )}
                      </div>

                      {item.variant.requiresSerial &&
                        selectedPurchase.status === "RECEIVED" && (
                          <div className="space-y-2 border-t border-zinc-200 pt-3 dark:border-zinc-800">
                            {remainingSlots > 0 && (
                              <div className="space-y-2">
                                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                                  Register IMEI / Serial Numbers ({remainingSlots} remaining,
                                  one per line or comma-separated)
                                </label>
                                <div className="flex flex-col gap-2 sm:flex-row">
                                  <textarea
                                    rows={2}
                                    value={serialInputs[item.id] ?? ""}
                                    onChange={(e) =>
                                      setSerialInputs((prev) => ({
                                        ...prev,
                                        [item.id]: e.target.value,
                                      }))
                                    }
                                    placeholder="356912345678901&#10;356912345678902"
                                    className="flex-1 rounded-lg border border-zinc-300 bg-white px-3 py-1.5 font-mono text-xs dark:border-zinc-700 dark:bg-zinc-900"
                                  />
                                  <button
                                    type="button"
                                    disabled={savingSerialsFor === item.id}
                                    onClick={() =>
                                      handleRegisterSerials(selectedPurchase.id, item.id)
                                    }
                                    className="shrink-0 self-start rounded-lg bg-zinc-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-zinc-800 disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
                                  >
                                    {savingSerialsFor === item.id
                                      ? "Saving..."
                                      : "Register IMEIs"}
                                  </button>
                                </div>
                              </div>
                            )}

                            {item.inventoryUnits.length > 0 && (
                              <div className="flex flex-wrap gap-1.5">
                                {item.inventoryUnits.map((u) => (
                                  <span
                                    key={u.id}
                                    className="inline-flex items-center gap-1.5 rounded-md border border-zinc-200 bg-white px-2 py-1 font-mono text-xs text-zinc-800 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
                                  >
                                    {u.imeiOrSerial}
                                    <span className="text-[10px] text-emerald-700 dark:text-emerald-400">
                                      ({u.status})
                                    </span>
                                    {u.status === "IN_STOCK" && (
                                      <button
                                        type="button"
                                        aria-label={`Remove ${u.imeiOrSerial}`}
                                        onClick={() =>
                                          handleRemoveSerial(selectedPurchase.id, u.id)
                                        }
                                        className="text-zinc-400 hover:text-red-600 dark:text-zinc-500"
                                      >
                                        &times;
                                      </button>
                                    )}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <p className="py-12 text-center text-sm text-zinc-500 dark:text-zinc-400">
              Select a purchase order to view items, receive stock, or register IMEI/serial
              numbers.
            </p>
          )}
        </section>
      </div>

      <ConfirmDialog
        open={Boolean(receiveTarget)}
        title="Receive Purchase Order"
        description={`Marking "${receiveTarget?.purchaseNumber ?? ""}" as RECEIVED will atomically increment stockQty for all included variants. Continue?`}
        confirmLabel="Mark Received"
        destructive={false}
        loading={receiving}
        onCancel={() => setReceiveTarget(null)}
        onConfirm={confirmReceive}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Purchase Order"
        description={`Are you sure you want to delete "${deleteTarget?.purchaseNumber ?? ""}"?`}
        confirmLabel="Delete Purchase"
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
