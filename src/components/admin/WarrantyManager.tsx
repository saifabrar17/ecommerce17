"use client";

import { useCallback, useEffect, useState } from "react";
import type { WarrantyClaimStatus } from "@prisma/client";
import { WARRANTY_CLAIM_STATUS_LABELS } from "@/lib/order-utils";
import { useToast } from "@/components/admin/ToastProvider";

interface LookupUnit {
  id: string;
  imeiOrSerial: string;
  status: string;
  warrantyStartsAt: string | null;
  warrantyEndsAt: string | null;
  isActive: boolean;
  remainingDays: number | null;
  productTitle: string;
  variantLabel: string;
  orderNumber: string | null;
  customerName: string | null;
  customerPhone: string | null;
  orderItemId: string | null;
}

interface ClaimRecord {
  id: string;
  issueDescription: string;
  claimStatus: WarrantyClaimStatus;
  resolutionNote: string | null;
  createdAt: string;
  resolvedAt: string | null;
  inventoryUnit: { id: string; imeiOrSerial: string } | null;
  replacementUnit: { id: string; imeiOrSerial: string } | null;
  orderItem: {
    productTitle: string;
    variantLabel: string;
    order: {
      orderNumber: string;
      customerName: string;
      customerPhone: string;
    };
  } | null;
}

export function WarrantyManager() {
  const { showToast } = useToast();
  const [query, setQuery] = useState("");
  const [lookupUnits, setLookupUnits] = useState<LookupUnit[]>([]);
  const [claims, setClaims] = useState<ClaimRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedUnit, setSelectedUnit] = useState<LookupUnit | null>(null);
  const [issueDescription, setIssueDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [editingClaim, setEditingClaim] = useState<ClaimRecord | null>(null);
  const [claimStatus, setClaimStatus] = useState<WarrantyClaimStatus>("OPEN");
  const [resolutionNote, setResolutionNote] = useState("");

  const fetchData = useCallback(
    async (searchQ = "") => {
      setLoading(true);
      try {
        const url = searchQ.trim()
          ? `/api/admin/warranty?q=${encodeURIComponent(searchQ.trim())}`
          : "/api/admin/warranty";
        const res = await fetch(url);
        const data = await res.json();
        if (!res.ok) {
          showToast(data.error || "Failed to load warranty data", "error");
          return;
        }
        setClaims(data.claims ?? []);
        setLookupUnits(data.lookupUnits ?? []);
      } catch {
        showToast("Network error loading warranty data", "error");
      } finally {
        setLoading(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchData();
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchData]);

  async function handleSearch(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    await fetchData(query);
  }

  async function handleCreateClaim(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!selectedUnit) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/warranty", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          inventoryUnitId: selectedUnit.id,
          orderItemId: selectedUnit.orderItemId,
          issueDescription,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Failed to open claim", "error");
        return;
      }
      showToast("Warranty claim opened", "success");
      setSelectedUnit(null);
      setIssueDescription("");
      await fetchData(query);
    } catch {
      showToast("Network error opening claim", "error");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSaveClaimUpdate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editingClaim) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/admin/warranty/${editingClaim.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          claimStatus,
          resolutionNote: resolutionNote.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Failed to update claim", "error");
        return;
      }
      showToast("Warranty claim updated", "success");
      setEditingClaim(null);
      await fetchData(query);
    } catch {
      showToast("Network error updating claim", "error");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
          Warranty Tracking &amp; Claims
        </h1>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          Look up warranty validity by IMEI / Serial Number, Order Number, or
          Customer Phone, and track repair/replacement claims.
        </p>
      </div>

      {/* Lookup Bar */}
      <form
        onSubmit={handleSearch}
        className="flex flex-wrap gap-2 rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"
      >
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search IMEI/Serial, Order # (BNF-...), or Phone (01...)..."
          className="w-full min-w-0 flex-1 rounded-lg border border-zinc-300 px-3.5 py-2 text-sm outline-none focus:border-zinc-900 sm:min-w-[16rem] dark:border-zinc-700 dark:focus:border-zinc-400"
        />
        <button
          type="submit"
          className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
        >
          Check Warranty
        </button>
      </form>

      {/* Lookup Results */}
      {query.trim() && (
        <div className="space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Search Results ({lookupUnits.length})
          </h2>
          {lookupUnits.length === 0 ? (
            <p className="rounded-xl border border-dashed border-zinc-300 bg-white p-5 text-center text-xs text-zinc-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400">
              No matching serialized units found.
            </p>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {lookupUnits.map((unit) => (
                <div
                  key={unit.id}
                  className="rounded-xl border border-zinc-200 bg-white p-4 text-xs dark:border-zinc-800 dark:bg-zinc-900"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-mono text-sm font-bold text-zinc-900 dark:text-zinc-100">
                        {unit.imeiOrSerial}
                      </p>
                      <p className="font-medium text-zinc-700 dark:text-zinc-300">
                        {unit.productTitle} — {unit.variantLabel}
                      </p>
                    </div>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${
                        unit.isActive
                          ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-300"
                          : "border-zinc-200 bg-zinc-100 text-zinc-600 dark:border-zinc-800 dark:bg-zinc-800 dark:text-zinc-400"
                      }`}
                    >
                      {unit.warrantyEndsAt
                        ? unit.isActive
                          ? `Active (${unit.remainingDays}d left)`
                          : "Expired"
                        : unit.status}
                    </span>
                  </div>

                  {unit.orderNumber && (
                    <p className="mt-2 text-zinc-600 dark:text-zinc-400">
                      Order <strong className="font-mono">{unit.orderNumber}</strong>{" "}
                      &middot; {unit.customerName} ({unit.customerPhone})
                    </p>
                  )}

                  {unit.warrantyEndsAt && (
                    <p className="mt-1 text-zinc-500 dark:text-zinc-400">
                      Coverage:{" "}
                      {unit.warrantyStartsAt
                        ? new Date(unit.warrantyStartsAt).toLocaleDateString("en-GB")
                        : "—"}{" "}
                      &rarr;{" "}
                      {new Date(unit.warrantyEndsAt).toLocaleDateString("en-GB")}
                    </p>
                  )}

                  <button
                    type="button"
                    onClick={() => setSelectedUnit(unit)}
                    className="mt-3 rounded-lg border border-zinc-300 px-3 py-1 text-xs font-semibold text-zinc-800 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
                  >
                    + Open Warranty Claim
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Open Claim Form */}
      {selectedUnit && (
        <form
          onSubmit={handleCreateClaim}
          className="space-y-3 rounded-xl border border-blue-200 bg-blue-50/50 p-4 dark:border-blue-800/60"
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-blue-900">
              New Claim for{" "}
              <span className="font-mono">{selectedUnit.imeiOrSerial}</span>
            </p>
            <button
              type="button"
              onClick={() => setSelectedUnit(null)}
              className="text-xs text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
            >
              Cancel
            </button>
          </div>
          <textarea
            required
            rows={2}
            value={issueDescription}
            onChange={(e) => setIssueDescription(e.target.value)}
            placeholder="Describe the reported hardware/software issue..."
            className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs dark:border-zinc-700 dark:bg-zinc-900"
          />
          <button
            type="submit"
            disabled={submitting}
            className="rounded-lg bg-zinc-900 px-4 py-1.5 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
          >
            {submitting ? "Saving..." : "Submit Claim"}
          </button>
        </form>
      )}

      {/* Claims Table */}
      <div className="space-y-2.5">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
          Warranty Claims ({claims.length})
        </h2>
        <div className="overflow-x-auto rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
          <table className="w-full min-w-[44rem] border-collapse text-left text-xs">
            <thead className="border-b border-zinc-200 bg-zinc-50 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:border-zinc-800 dark:bg-zinc-800/60 dark:text-zinc-400">
              <tr>
                <th className="px-4 py-3">IMEI / Order</th>
                <th className="px-4 py-3">Product</th>
                <th className="px-4 py-3">Issue</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-zinc-500 dark:text-zinc-400">
                    Loading claims...
                  </td>
                </tr>
              ) : claims.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-zinc-500 dark:text-zinc-400">
                    No warranty claims recorded yet.
                  </td>
                </tr>
              ) : (
                claims.map((c) => (
                  <tr key={c.id}>
                    <td className="px-4 py-3">
                      <p className="font-mono font-bold text-zinc-900 dark:text-zinc-100">
                        {c.inventoryUnit?.imeiOrSerial ?? "N/A"}
                      </p>
                      <p className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                        {c.orderItem?.order.orderNumber ?? ""}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-zinc-700 dark:text-zinc-300">
                      {c.orderItem?.productTitle ?? "—"}
                    </td>
                    <td className="px-4 py-3 text-zinc-600 dark:text-zinc-400">
                      <p>{c.issueDescription}</p>
                      {c.resolutionNote && (
                        <p className="mt-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                          Note: {c.resolutionNote}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-0.5 text-[11px] font-semibold text-zinc-800 dark:border-zinc-800 dark:bg-zinc-800/60 dark:text-zinc-200">
                        {WARRANTY_CLAIM_STATUS_LABELS[c.claimStatus]}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingClaim(c);
                          setClaimStatus(c.claimStatus);
                          setResolutionNote(c.resolutionNote ?? "");
                        }}
                        className="rounded-lg border border-zinc-300 px-2.5 py-1 text-xs font-semibold text-zinc-800 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
                      >
                        Update
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit Claim Modal */}
      {editingClaim && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditingClaim(null);
          }}
        >
          <form
            onSubmit={handleSaveClaimUpdate}
            className="w-full max-w-md space-y-4 rounded-2xl border border-zinc-200 bg-white p-6 shadow-xl dark:border-zinc-800 dark:bg-zinc-900"
          >
            <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
              Update Warranty Claim
            </h3>
            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-zinc-700 dark:text-zinc-300">Status</span>
              <select
                value={claimStatus}
                onChange={(e) =>
                  setClaimStatus(e.target.value as WarrantyClaimStatus)
                }
                className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs dark:border-zinc-700 dark:bg-zinc-900"
              >
                {(
                  Object.keys(WARRANTY_CLAIM_STATUS_LABELS) as WarrantyClaimStatus[]
                ).map((st) => (
                  <option key={st} value={st}>
                    {WARRANTY_CLAIM_STATUS_LABELS[st]}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-zinc-700 dark:text-zinc-300">Resolution Note</span>
              <textarea
                rows={3}
                value={resolutionNote}
                onChange={(e) => setResolutionNote(e.target.value)}
                placeholder="Repair details, replacement summary..."
                className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-xs dark:border-zinc-700"
              />
            </label>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingClaim(null)}
                className="rounded-lg border border-zinc-300 px-3 py-1.5 text-xs font-medium text-zinc-700 dark:border-zinc-700 dark:text-zinc-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-lg bg-zinc-900 px-4 py-1.5 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
              >
                Save Update
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
