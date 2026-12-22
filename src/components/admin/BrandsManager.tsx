"use client";

import { useState } from "react";
import { slugify } from "@/lib/admin-utils";
import { AdminModal } from "@/components/admin/AdminModal";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { useToast } from "@/components/admin/ToastProvider";

export interface BrandRow {
  id: string;
  name: string;
  slug: string;
  logoUrl: string | null;
  _count: {
    products: number;
  };
}

interface BrandsManagerProps {
  initialBrands: BrandRow[];
}

export function BrandsManager({ initialBrands }: BrandsManagerProps) {
  const toast = useToast();
  const [brands, setBrands] = useState<BrandRow[]>(initialBrands);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [logoUrl, setLogoUrl] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<BrandRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  function resetForm() {
    setEditingId(null);
    setName("");
    setSlug("");
    setSlugTouched(false);
    setLogoUrl("");
  }

  function closeModal() {
    setModalOpen(false);
    resetForm();
  }

  function openCreate() {
    resetForm();
    setModalOpen(true);
  }

  function startEdit(brand: BrandRow) {
    setEditingId(brand.id);
    setName(brand.name);
    setSlug(brand.slug);
    setSlugTouched(true);
    setLogoUrl(brand.logoUrl ?? "");
    setModalOpen(true);
  }

  async function refreshBrands() {
    const res = await fetch("/api/admin/brands");
    const data = await res.json();
    if (res.ok && Array.isArray(data.brands)) {
      setBrands(data.brands);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);

    try {
      const payload = {
        name,
        slug: slug || slugify(name),
        logoUrl,
      };
      const url = editingId ? `/api/admin/brands/${editingId}` : "/api/admin/brands";
      const method = editingId ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Failed to save brand.");
        return;
      }

      await refreshBrands();
      toast.success(editingId ? "Brand updated." : "Brand created.");
      closeModal();
    } catch {
      toast.error("Network error while saving brand.");
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/admin/brands/${deleteTarget.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Failed to delete brand.");
      } else {
        toast.success(`Deleted brand "${deleteTarget.name}".`);
        if (editingId === deleteTarget.id) resetForm();
        await refreshBrands();
      }
    } catch {
      toast.error("Network error while deleting brand.");
    } finally {
      setDeleting(false);
      setDeleteTarget(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">Brands</h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Manage product brands (e.g., Anker, Ugreen, Xiaomi, Apple) used across catalog
            filters and product pages.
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
            All Brands ({brands.length})
          </h2>
        </div>

        <div
          tabIndex={0}
          role="region"
          aria-label="Brands list"
          className="max-h-[560px] overflow-auto"
        >
          <table className="w-full border-collapse text-left text-sm">
            <thead className="sticky top-0 z-10 border-b border-zinc-200 bg-zinc-50 text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:border-zinc-800 dark:bg-zinc-800/60 dark:text-zinc-400">
              <tr>
                <th className="px-4 py-3">Brand</th>
                <th className="px-4 py-3">Slug</th>
                <th className="px-4 py-3">Products</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {brands.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center text-zinc-500 dark:text-zinc-400">
                    No brands found. Click &ldquo;+ Add New&rdquo; to create one.
                  </td>
                </tr>
              ) : (
                brands.map((brand) => (
                  <tr key={brand.id} className="hover:bg-zinc-50/70 dark:hover:bg-zinc-800/50">
                    <td className="px-4 py-3 font-medium text-zinc-900 dark:text-zinc-100">
                      <div className="flex items-center gap-2.5">
                        {brand.logoUrl ? (
                          <img
                            src={brand.logoUrl}
                            alt={`${brand.name} logo`}
                            className="h-7 w-7 rounded border border-zinc-200 object-contain bg-white dark:border-zinc-800 dark:bg-zinc-900"
                          />
                        ) : (
                          <div className="flex h-7 w-7 items-center justify-center rounded border border-zinc-200 bg-zinc-100 text-xs font-semibold text-zinc-500 dark:border-zinc-800 dark:bg-zinc-800 dark:text-zinc-400">
                            {brand.name.slice(0, 1).toUpperCase()}
                          </div>
                        )}
                        <span>{brand.name}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-zinc-600 dark:text-zinc-400">
                      {brand.slug}
                    </td>
                    <td className="px-4 py-3 text-zinc-700 dark:text-zinc-300">{brand._count.products}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => startEdit(brand)}
                          className="rounded border border-zinc-200 px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(brand)}
                          className="rounded border border-red-200 px-2.5 py-1 text-xs font-medium text-red-600 hover:bg-red-50 dark:border-red-800/60 dark:text-red-400 dark:hover:bg-red-950/60"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <AdminModal
        open={modalOpen}
        title={editingId ? "Edit Brand" : "New Brand"}
        description={
          editingId
            ? "Update brand name, slug, or logo."
            : "Add a new brand to your catalog."
        }
        size="md"
        busy={saving}
        onClose={closeModal}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="brand-name" className="mb-1 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
              Name *
            </label>
            <input
              id="brand-name"
              type="text"
              required
              autoFocus
              value={name}
              onChange={(e) => {
                const val = e.target.value;
                setName(val);
                if (!slugTouched) setSlug(slugify(val));
              }}
              placeholder="e.g. Anker"
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900 dark:border-zinc-700 dark:text-zinc-100 dark:focus:border-zinc-400"
            />
          </div>

          <div>
            <label htmlFor="brand-slug" className="mb-1 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
              Slug *
            </label>
            <input
              id="brand-slug"
              type="text"
              required
              value={slug}
              onChange={(e) => {
                setSlugTouched(true);
                setSlug(e.target.value);
              }}
              placeholder="anker"
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 font-mono text-sm text-zinc-900 outline-none focus:border-zinc-900 dark:border-zinc-700 dark:text-zinc-100 dark:focus:border-zinc-400"
            />
          </div>

          <div>
            <label htmlFor="brand-logo" className="mb-1 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
              Logo URL
            </label>
            <input
              id="brand-logo"
              type="url"
              value={logoUrl}
              onChange={(e) => setLogoUrl(e.target.value)}
              placeholder="https://res.cloudinary.com/..."
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900 dark:border-zinc-700 dark:text-zinc-100 dark:focus:border-zinc-400"
            />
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
              {saving ? "Saving..." : editingId ? "Update Brand" : "Create Brand"}
            </button>
          </div>
        </form>
      </AdminModal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Brand"
        description={`Are you sure you want to delete "${deleteTarget?.name ?? ""}"?`}
        confirmLabel="Delete Brand"
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
