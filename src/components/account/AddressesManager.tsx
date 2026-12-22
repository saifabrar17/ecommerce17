"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  BD_DISTRICTS_BY_DIVISION,
  BD_DIVISIONS,
  isValidBdPhone,
} from "@/lib/order-utils";
import { useToast } from "@/components/admin/ToastProvider";

export interface SavedAddressItem {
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

interface FormState {
  label: string;
  recipientName: string;
  phone: string;
  division: string;
  district: string;
  address: string;
  isDefaultShipping: boolean;
  isDefaultBilling: boolean;
}

function emptyForm(defaultName = "", defaultPhone = ""): FormState {
  return {
    label: "Home",
    recipientName: defaultName,
    phone: defaultPhone,
    division: "Dhaka",
    district: "Dhaka",
    address: "",
    isDefaultShipping: false,
    isDefaultBilling: false,
  };
}

export function AddressesManager({
  initialAddresses,
  defaultName,
  defaultPhone,
}: {
  initialAddresses: SavedAddressItem[];
  defaultName?: string;
  defaultPhone?: string;
}) {
  const { showToast } = useToast();
  const router = useRouter();
  const [addresses, setAddresses] = useState<SavedAddressItem[]>(initialAddresses);
  const [showForm, setShowForm] = useState(initialAddresses.length === 0);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(() =>
    emptyForm(defaultName, defaultPhone)
  );
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const districts = BD_DISTRICTS_BY_DIVISION[form.division] ?? [form.division];

  function openNewForm() {
    setEditingId(null);
    setForm(emptyForm(defaultName, defaultPhone));
    setErrorMsg(null);
    setShowForm(true);
  }

  function openEditForm(addr: SavedAddressItem) {
    setEditingId(addr.id);
    setForm({
      label: addr.label,
      recipientName: addr.recipientName,
      phone: addr.phone,
      division: addr.division,
      district: addr.district,
      address: addr.address,
      isDefaultShipping: addr.isDefaultShipping,
      isDefaultBilling: addr.isDefaultBilling,
    });
    setErrorMsg(null);
    setShowForm(true);
  }

  function handleDivisionChange(nextDiv: string) {
    const nextDistricts = BD_DISTRICTS_BY_DIVISION[nextDiv] ?? [nextDiv];
    setForm((prev) => ({
      ...prev,
      division: nextDiv,
      district: nextDistricts[0],
    }));
  }

  async function refreshAddresses() {
    const res = await fetch("/api/account/addresses", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setAddresses(data.addresses ?? []);
    }
    router.refresh();
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMsg(null);

    if (!isValidBdPhone(form.phone)) {
      setErrorMsg("Enter a valid Bangladesh phone number (01XXXXXXXXX).");
      return;
    }

    setSaving(true);
    try {
      const url = editingId
        ? `/api/account/addresses/${encodeURIComponent(editingId)}`
        : "/api/account/addresses";
      const method = editingId ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Could not save address.");
        return;
      }

      await refreshAddresses();
      setShowForm(false);
      setEditingId(null);
      showToast(
        editingId ? "Address updated." : "Address saved.",
        "success"
      );
    } catch {
      setErrorMsg("Network error while saving address.");
    } finally {
      setSaving(false);
    }
  }

  async function handleSetDefault(
    id: string,
    field: "isDefaultShipping" | "isDefaultBilling"
  ) {
    setBusyId(id);
    try {
      const res = await fetch(
        `/api/account/addresses/${encodeURIComponent(id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ [field]: true }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Could not update default address.", "error");
        return;
      }
      await refreshAddresses();
      showToast(
        field === "isDefaultShipping"
          ? "Default shipping address updated."
          : "Default billing address updated.",
        "success"
      );
    } catch {
      showToast("Network error updating default address.", "error");
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(id: string) {
    setBusyId(id);
    try {
      const res = await fetch(
        `/api/account/addresses/${encodeURIComponent(id)}`,
        { method: "DELETE" }
      );
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Could not delete address.", "error");
        return;
      }
      await refreshAddresses();
      if (editingId === id) {
        setEditingId(null);
        setShowForm(false);
      }
      showToast("Address deleted.", "success");
    } catch {
      showToast("Network error deleting address.", "error");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-zinc-900 dark:text-zinc-100">
            Saved Addresses
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Your default shipping address is automatically pre-filled at checkout.
          </p>
        </div>
        {!showForm && (
          <button
            type="button"
            onClick={openNewForm}
            className="rounded-xl bg-zinc-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
          >
            + Add New Address
          </button>
        )}
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6 dark:border-zinc-800 dark:bg-zinc-900"
        >
          <div className="flex items-center justify-between border-b border-zinc-100 pb-3 dark:border-zinc-800">
            <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              {editingId ? "Edit Address" : "Add New Address"}
            </h3>
            {addresses.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setShowForm(false);
                  setEditingId(null);
                  setErrorMsg(null);
                }}
                className="text-xs font-medium text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
              >
                Cancel
              </button>
            )}
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300"
            >
              {errorMsg}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-3">
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-zinc-800 dark:text-zinc-200">
                Label *
              </span>
              <input
                type="text"
                required
                value={form.label}
                onChange={(e) => setForm({ ...form, label: e.target.value })}
                placeholder="Home, Office..."
                className="w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:focus:border-zinc-400"
              />
            </label>

            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-zinc-800 dark:text-zinc-200">
                Recipient Name *
              </span>
              <input
                type="text"
                required
                value={form.recipientName}
                onChange={(e) =>
                  setForm({ ...form, recipientName: e.target.value })
                }
                placeholder="Full name"
                className="w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:focus:border-zinc-400"
              />
            </label>

            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-zinc-800 dark:text-zinc-200">
                BD Phone *
              </span>
              <input
                type="tel"
                required
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="01XXXXXXXXX"
                className="w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2 font-mono text-sm text-zinc-900 outline-none focus:border-zinc-900 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:focus:border-zinc-400"
              />
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-zinc-800 dark:text-zinc-200">
                Division *
              </span>
              <select
                value={form.division}
                onChange={(e) => handleDivisionChange(e.target.value)}
                className="w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:focus:border-zinc-400"
              >
                {BD_DIVISIONS.map((div) => (
                  <option key={div} value={div}>
                    {div}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-zinc-800 dark:text-zinc-200">
                District *
              </span>
              <select
                value={form.district}
                onChange={(e) => setForm({ ...form, district: e.target.value })}
                className="w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:focus:border-zinc-400"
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
            <span className="font-medium text-zinc-800 dark:text-zinc-200">
              Street Address *
            </span>
            <textarea
              required
              rows={2}
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              placeholder="House, Road, Block/Area, Landmark..."
              className="w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:focus:border-zinc-400"
            />
          </label>

          <div className="flex flex-wrap gap-5 text-sm">
            <label className="inline-flex cursor-pointer items-center gap-2 text-zinc-700 dark:text-zinc-300">
              <input
                type="checkbox"
                checked={form.isDefaultShipping}
                onChange={(e) =>
                  setForm({ ...form, isDefaultShipping: e.target.checked })
                }
                className="h-4 w-4 rounded border-zinc-300 text-zinc-900 focus:ring-zinc-900 dark:border-zinc-600 dark:bg-zinc-800"
              />
              Set as default shipping address
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2 text-zinc-700 dark:text-zinc-300">
              <input
                type="checkbox"
                checked={form.isDefaultBilling}
                onChange={(e) =>
                  setForm({ ...form, isDefaultBilling: e.target.checked })
                }
                className="h-4 w-4 rounded border-zinc-300 text-zinc-900 focus:ring-zinc-900 dark:border-zinc-600 dark:bg-zinc-800"
              />
              Set as default billing address
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            {addresses.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setShowForm(false);
                  setEditingId(null);
                  setErrorMsg(null);
                }}
                className="rounded-xl border border-zinc-300 px-4 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                Cancel
              </button>
            )}
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-zinc-900 px-5 py-2 text-xs font-semibold text-white transition hover:bg-zinc-800 disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
            >
              {saving
                ? "Saving..."
                : editingId
                  ? "Update Address"
                  : "Save Address"}
            </button>
          </div>
        </form>
      )}

      {addresses.length === 0 && !showForm ? (
        <div className="rounded-2xl border border-dashed border-zinc-300 bg-white px-6 py-12 text-center dark:border-zinc-700 dark:bg-zinc-900">
          <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            No saved addresses yet
          </p>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            Add an address to speed up checkout.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {addresses.map((addr) => {
            const isBusy = busyId === addr.id;
            return (
              <article
                key={addr.id}
                className={`flex flex-col rounded-2xl border bg-white p-5 dark:bg-zinc-900 ${
                  addr.isDefaultShipping
                    ? "border-zinc-900 dark:border-zinc-400"
                    : "border-zinc-200 dark:border-zinc-800"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                    {addr.label}
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {addr.isDefaultShipping && (
                      <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800 border border-emerald-200 dark:border-emerald-800/60 dark:bg-emerald-950/60 dark:text-emerald-300">
                        Default Shipping
                      </span>
                    )}
                    {addr.isDefaultBilling && (
                      <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-800 border border-blue-200 dark:border-blue-800/60 dark:bg-blue-950/60 dark:text-blue-300">
                        Default Billing
                      </span>
                    )}
                  </div>
                </div>

                <div className="mt-3 space-y-1 text-sm text-zinc-700 dark:text-zinc-300">
                  <p className="font-medium text-zinc-900 dark:text-zinc-100">
                    {addr.recipientName}
                  </p>
                  <p className="font-mono text-xs text-zinc-600 dark:text-zinc-400">
                    {addr.phone}
                  </p>
                  <p className="break-words">{addr.address}</p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    {addr.district}, {addr.division}
                  </p>
                </div>

                <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-zinc-100 pt-3.5 mt-4 dark:border-zinc-800">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => openEditForm(addr)}
                    className="rounded-lg border border-zinc-200 px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
                  >
                    Edit
                  </button>
                  {!addr.isDefaultShipping && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        handleSetDefault(addr.id, "isDefaultShipping")
                      }
                      className="rounded-lg border border-zinc-200 px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
                    >
                      Set Default Ship
                    </button>
                  )}
                  {!addr.isDefaultBilling && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        handleSetDefault(addr.id, "isDefaultBilling")
                      }
                      className="rounded-lg border border-zinc-200 px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
                    >
                      Set Default Bill
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleDelete(addr.id)}
                    className="ml-auto rounded-lg px-2.5 py-1 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-50 dark:text-red-400 dark:hover:bg-red-950/50"
                  >
                    Delete
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
