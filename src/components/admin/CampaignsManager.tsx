"use client";

import { useState } from "react";
import { AdminModal } from "@/components/admin/AdminModal";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { useToast } from "@/components/admin/ToastProvider";

export interface CampaignRow {
  id: string;
  title: string;
  subtitle: string | null;
  imageUrl: string;
  ctaText: string | null;
  ctaLink: string | null;
  isActive: boolean;
  sortOrder: number;
  startsAt: string | null;
  endsAt: string | null;
}

interface CampaignsManagerProps {
  initialCampaigns: CampaignRow[];
}

function toDatetimeLocalValue(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function CampaignsManager({ initialCampaigns }: CampaignsManagerProps) {
  const toast = useToast();
  const [campaigns, setCampaigns] = useState<CampaignRow[]>(initialCampaigns);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [ctaText, setCtaText] = useState("");
  const [ctaLink, setCtaLink] = useState("");
  const [sortOrder, setSortOrder] = useState("0");
  const [isActive, setIsActive] = useState(true);
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<CampaignRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  function resetForm() {
    setEditingId(null);
    setTitle("");
    setSubtitle("");
    setImageUrl("");
    setCtaText("");
    setCtaLink("");
    setSortOrder("0");
    setIsActive(true);
    setStartsAt("");
    setEndsAt("");
  }

  function closeModal() {
    setModalOpen(false);
    resetForm();
  }

  function openCreate() {
    resetForm();
    setModalOpen(true);
  }

  function startEdit(c: CampaignRow) {
    setEditingId(c.id);
    setTitle(c.title);
    setSubtitle(c.subtitle ?? "");
    setImageUrl(c.imageUrl);
    setCtaText(c.ctaText ?? "");
    setCtaLink(c.ctaLink ?? "");
    setSortOrder(String(c.sortOrder));
    setIsActive(c.isActive);
    setStartsAt(toDatetimeLocalValue(c.startsAt));
    setEndsAt(toDatetimeLocalValue(c.endsAt));
    setModalOpen(true);
  }

  async function refreshCampaigns() {
    const res = await fetch("/api/admin/campaigns");
    const data = await res.json();
    if (res.ok && Array.isArray(data.campaigns)) {
      setCampaigns(data.campaigns);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);

    try {
      const payload = {
        title,
        subtitle: subtitle || null,
        imageUrl,
        ctaText: ctaText || null,
        ctaLink: ctaLink || null,
        sortOrder: Number(sortOrder) || 0,
        isActive,
        startsAt: startsAt ? new Date(startsAt).toISOString() : null,
        endsAt: endsAt ? new Date(endsAt).toISOString() : null,
      };

      const url = editingId
        ? `/api/admin/campaigns/${editingId}`
        : "/api/admin/campaigns";
      const method = editingId ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (!res.ok) {
        toast.error(data.error ?? "Failed to save campaign banner.");
        return;
      }

      await refreshCampaigns();
      toast.success(editingId ? "Campaign banner updated." : "Campaign banner created.");
      closeModal();
    } catch {
      toast.error("Network error while saving campaign banner.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(c: CampaignRow) {
    try {
      const res = await fetch(`/api/admin/campaigns/${c.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !c.isActive }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Failed to toggle banner status.");
        return;
      }
      await refreshCampaigns();
      toast.success(`Banner "${c.title}" ${!c.isActive ? "activated" : "deactivated"}.`);
    } catch {
      toast.error("Failed to update banner.");
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/admin/campaigns/${deleteTarget.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Failed to delete campaign banner.");
      } else {
        toast.success(`Deleted banner "${deleteTarget.title}".`);
        if (editingId === deleteTarget.id) resetForm();
        await refreshCampaigns();
      }
    } catch {
      toast.error("Network error while deleting banner.");
    } finally {
      setDeleting(false);
      setDeleteTarget(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
            Campaign Banners
          </h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Manage homepage hero banners and promotional strips with optional schedule
            windows.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
        >
          + Add New
        </button>
      </div>

      <section className="rounded-xl border border-zinc-200 bg-white shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
        <div className="border-b border-zinc-200 px-5 py-4 dark:border-zinc-800">
          <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
            All Banners ({campaigns.length})
          </h2>
        </div>

        <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
          {campaigns.length === 0 ? (
            <div className="px-5 py-10 text-center text-sm text-zinc-500 dark:text-zinc-400">
              No campaign banners yet. Click &ldquo;+ Add New&rdquo; to create one.
            </div>
          ) : (
            campaigns.map((c) => (
              <div
                key={c.id}
                className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-start gap-3">
                  <img
                    src={c.imageUrl}
                    alt={c.title}
                    className="h-16 w-28 shrink-0 rounded-lg border border-zinc-200 object-cover bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-800"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="truncate font-medium text-zinc-900 dark:text-zinc-100">
                        {c.title}
                      </span>
                      <span className="rounded bg-zinc-100 px-1.5 py-0.5 text-[11px] font-mono text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
                        #{c.sortOrder}
                      </span>
                    </div>
                    {c.subtitle && (
                      <p className="mt-0.5 line-clamp-1 text-xs text-zinc-500 dark:text-zinc-400">
                        {c.subtitle}
                      </p>
                    )}
                    {c.ctaText && (
                      <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
                        CTA: <span className="font-medium">{c.ctaText}</span>{" "}
                        {c.ctaLink ? `(${c.ctaLink})` : ""}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => toggleActive(c)}
                    className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                      c.isActive
                        ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300"
                        : "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400"
                    }`}
                  >
                    {c.isActive ? "Active" : "Inactive"}
                  </button>
                  <button
                    type="button"
                    onClick={() => startEdit(c)}
                    className="rounded border border-zinc-200 px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(c)}
                    className="rounded border border-red-200 px-2.5 py-1 text-xs font-medium text-red-600 hover:bg-red-50 dark:border-red-800/60 dark:text-red-400 dark:hover:bg-red-950/60"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      <AdminModal
        open={modalOpen}
        title={editingId ? "Edit Campaign Banner" : "New Campaign Banner"}
        description={
          editingId
            ? "Update banner copy, link, image, and schedule window."
            : "Create a homepage hero banner or promotional strip."
        }
        size="md"
        busy={saving}
        onClose={closeModal}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="camp-title" className="mb-1 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
              Title *
            </label>
            <input
              id="camp-title"
              type="text"
              required
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. China Tech Pre-Book Deals"
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900 dark:border-zinc-700 dark:text-zinc-100"
            />
          </div>

          <div>
            <label htmlFor="camp-subtitle" className="mb-1 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
              Subtitle
            </label>
            <input
              id="camp-subtitle"
              type="text"
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              placeholder="12–18 days air cargo directly to Dhaka"
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900 dark:border-zinc-700 dark:text-zinc-100"
            />
          </div>

          <div>
            <label htmlFor="camp-image" className="mb-1 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
              Banner Image URL *
            </label>
            <input
              id="camp-image"
              type="url"
              required
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              placeholder="https://res.cloudinary.com/..."
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900 dark:border-zinc-700 dark:text-zinc-100"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="camp-cta-text" className="mb-1 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                CTA Text
              </label>
              <input
                id="camp-cta-text"
                type="text"
                value={ctaText}
                onChange={(e) => setCtaText(e.target.value)}
                placeholder="Shop Now"
                className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900 dark:border-zinc-700 dark:text-zinc-100"
              />
            </div>
            <div>
              <label htmlFor="camp-cta-link" className="mb-1 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                CTA Link
              </label>
              <input
                id="camp-cta-link"
                type="text"
                value={ctaLink}
                onChange={(e) => setCtaLink(e.target.value)}
                placeholder="/products?mode=PRE_BOOK"
                className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900 dark:border-zinc-700 dark:text-zinc-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="camp-start" className="mb-1 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                Starts At
              </label>
              <input
                id="camp-start"
                type="datetime-local"
                value={startsAt}
                onChange={(e) => setStartsAt(e.target.value)}
                className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900 dark:border-zinc-700 dark:text-zinc-100"
              />
            </div>
            <div>
              <label htmlFor="camp-end" className="mb-1 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                Ends At
              </label>
              <input
                id="camp-end"
                type="datetime-local"
                value={endsAt}
                onChange={(e) => setEndsAt(e.target.value)}
                className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900 dark:border-zinc-700 dark:text-zinc-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 items-center gap-3">
            <div>
              <label htmlFor="camp-order" className="mb-1 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                Sort Order
              </label>
              <input
                id="camp-order"
                type="number"
                min={0}
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value)}
                className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900 dark:border-zinc-700 dark:text-zinc-100"
              />
            </div>
            <div className="flex items-center gap-2 pt-5">
              <input
                id="camp-active"
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="h-4 w-4 rounded border-zinc-300 accent-zinc-900 dark:border-zinc-700"
              />
              <label htmlFor="camp-active" className="text-sm text-zinc-700 dark:text-zinc-300">
                Active
              </label>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-zinc-200 pt-4 dark:border-zinc-800">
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
              disabled={saving}
              className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
            >
              {saving ? "Saving..." : editingId ? "Update Banner" : "Create Banner"}
            </button>
          </div>
        </form>
      </AdminModal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Campaign Banner"
        description={`Are you sure you want to delete "${deleteTarget?.title ?? ""}"?`}
        confirmLabel="Delete Banner"
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
