"use client";

import { useState } from "react";
import { slugify } from "@/lib/admin-utils";
import { AdminModal } from "@/components/admin/AdminModal";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { useToast } from "@/components/admin/ToastProvider";

export interface SpecTemplateRow {
  id: string;
  categoryId: string;
  group: string;
  keyName: string;
  sortOrder: number;
}

export interface CategoryRow {
  id: string;
  name: string;
  slug: string;
  imageUrl: string | null;
  isActive: boolean;
  parentId: string | null;
  parent: { id: string; name: string } | null;
  specTemplates: SpecTemplateRow[];
  _count: {
    products: number;
    children: number;
    specTemplates: number;
  };
}

interface CategoriesManagerProps {
  initialCategories: CategoryRow[];
}

export function CategoriesManager({ initialCategories }: CategoriesManagerProps) {
  const toast = useToast();
  const [categories, setCategories] = useState<CategoryRow[]>(initialCategories);
  const [selectedId, setSelectedId] = useState<string>(
    initialCategories[0]?.id ?? ""
  );

  // Category form state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [parentId, setParentId] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [savingCategory, setSavingCategory] = useState(false);

  // Spec form state
  const [specGroup, setSpecGroup] = useState("");
  const [specKeyName, setSpecKeyName] = useState("");
  const [specSortOrder, setSpecSortOrder] = useState("0");
  const [savingSpec, setSavingSpec] = useState(false);

  // Feedback & confirm delete
  const [deleteTarget, setDeleteTarget] = useState<CategoryRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  const selectedCategory = categories.find((c) => c.id === selectedId) ?? null;

  function resetCategoryForm() {
    setEditingId(null);
    setName("");
    setSlug("");
    setSlugTouched(false);
    setParentId("");
    setImageUrl("");
    setIsActive(true);
  }

  function closeCategoryModal() {
    setModalOpen(false);
    resetCategoryForm();
  }

  function openCreateCategory() {
    resetCategoryForm();
    setModalOpen(true);
  }

  function startEditCategory(cat: CategoryRow) {
    setEditingId(cat.id);
    setName(cat.name);
    setSlug(cat.slug);
    setSlugTouched(true);
    setParentId(cat.parentId ?? "");
    setImageUrl(cat.imageUrl ?? "");
    setIsActive(cat.isActive);
    setModalOpen(true);
  }

  async function refreshCategories(nextSelectedId?: string) {
    const res = await fetch("/api/admin/categories");
    const data = await res.json();
    if (res.ok && Array.isArray(data.categories)) {
      setCategories(data.categories);
      if (nextSelectedId) {
        setSelectedId(nextSelectedId);
      } else if (!data.categories.some((c: CategoryRow) => c.id === selectedId)) {
        setSelectedId(data.categories[0]?.id ?? "");
      }
    }
  }

  async function handleCategorySubmit(e: React.FormEvent) {
    e.preventDefault();
    setSavingCategory(true);

    try {
      const payload = {
        name,
        slug: slug || slugify(name),
        parentId: parentId || null,
        imageUrl,
        isActive,
      };

      const url = editingId
        ? `/api/admin/categories/${editingId}`
        : "/api/admin/categories";
      const method = editingId ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (!res.ok) {
        toast.error(data.error ?? "Failed to save category.");
        return;
      }

      await refreshCategories(data.category?.id);
      toast.success(editingId ? "Category updated." : "Category created.");
      closeCategoryModal();
    } catch {
      toast.error("Network error while saving category.");
    } finally {
      setSavingCategory(false);
    }
  }

  async function toggleActive(cat: CategoryRow) {
    try {
      const res = await fetch(`/api/admin/categories/${cat.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !cat.isActive }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Failed to toggle category status.");
        return;
      }
      await refreshCategories();
      toast.success(`Category "${cat.name}" ${!cat.isActive ? "activated" : "hidden"}.`);
    } catch {
      toast.error("Failed to update category.");
    }
  }

  async function confirmDeleteCategory() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/admin/categories/${deleteTarget.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Failed to delete category.");
      } else {
        toast.success(`Deleted category "${deleteTarget.name}".`);
        if (editingId === deleteTarget.id) resetCategoryForm();
        await refreshCategories();
      }
    } catch {
      toast.error("Network error while deleting category.");
    } finally {
      setDeleting(false);
      setDeleteTarget(null);
    }
  }

  async function handleAddSpec(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedCategory) return;
    setSavingSpec(true);

    try {
      const res = await fetch(`/api/admin/categories/${selectedCategory.id}/specs`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          group: specGroup,
          keyName: specKeyName,
          sortOrder: Number(specSortOrder) || 0,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Failed to add spec key.");
        return;
      }
      setSpecKeyName("");
      setSpecSortOrder(String((Number(specSortOrder) || 0) + 1));
      await refreshCategories(selectedCategory.id);
      toast.success("Spec template key added.");
    } catch {
      toast.error("Network error while adding spec key.");
    } finally {
      setSavingSpec(false);
    }
  }

  async function handleDeleteSpec(specId: string) {
    if (!selectedCategory) return;
    try {
      const res = await fetch(
        `/api/admin/categories/${selectedCategory.id}/specs/${specId}`,
        { method: "DELETE" }
      );
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Failed to delete spec key.");
        return;
      }
      await refreshCategories(selectedCategory.id);
      toast.success("Spec template key removed.");
    } catch {
      toast.error("Network error while removing spec key.");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
            Categories &amp; Spec Templates
          </h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Manage product categories and define reusable spec keys for Product Detail and
            Compare views.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateCategory}
          className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
        >
          + Add New
        </button>
      </div>

      {/* Full-width Categories Table */}
      <section className="rounded-xl border border-zinc-200 bg-white shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
        <div className="border-b border-zinc-200 px-5 py-4 dark:border-zinc-800">
          <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
            All Categories ({categories.length})
          </h2>
        </div>

        <div
          tabIndex={0}
          role="region"
          aria-label="Categories list"
          className="max-h-[420px] overflow-auto"
        >
          <table className="w-full border-collapse text-left text-sm">
            <thead className="sticky top-0 z-10 border-b border-zinc-200 bg-zinc-50 text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:border-zinc-800 dark:bg-zinc-800/60 dark:text-zinc-400">
              <tr>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Products</th>
                <th className="px-4 py-3">Specs</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {categories.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-zinc-500 dark:text-zinc-400">
                    No categories yet. Click &ldquo;+ Add New&rdquo; to create your first category.
                  </td>
                </tr>
              ) : (
                categories.map((cat) => {
                  const isSelected = cat.id === selectedId;
                  return (
                    <tr
                      key={cat.id}
                      className={isSelected ? "bg-zinc-50 dark:bg-zinc-800/60" : "hover:bg-zinc-50/70 dark:hover:bg-zinc-800/50"}
                    >
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => setSelectedId(cat.id)}
                          className="text-left font-medium text-zinc-900 hover:underline dark:text-zinc-100"
                        >
                          {cat.name}
                        </button>
                        <div className="text-xs text-zinc-500 dark:text-zinc-400">
                          /{cat.slug}
                          {cat.parent ? ` • Parent: ${cat.parent.name}` : ""}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-zinc-700 dark:text-zinc-300">{cat._count.products}</td>
                      <td className="px-4 py-3 text-zinc-700 dark:text-zinc-300">
                        {cat.specTemplates.length}
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => toggleActive(cat)}
                          className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                            cat.isActive
                              ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300"
                              : "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400"
                          }`}
                        >
                          {cat.isActive ? "Active" : "Hidden"}
                        </button>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedId(cat.id)}
                            className="rounded border border-zinc-200 px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800"
                          >
                            Specs
                          </button>
                          <button
                            type="button"
                            onClick={() => startEditCategory(cat)}
                            className="rounded border border-zinc-200 px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(cat)}
                            className="rounded border border-red-200 px-2.5 py-1 text-xs font-medium text-red-600 hover:bg-red-50 dark:border-red-800/60 dark:text-red-400 dark:hover:bg-red-950/60"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      <AdminModal
        open={modalOpen}
        title={editingId ? "Edit Category" : "New Category"}
        description={
          editingId
            ? "Update category details and visibility."
            : "Create a product category for the catalog."
        }
        size="md"
        busy={savingCategory}
        onClose={closeCategoryModal}
      >
        <form onSubmit={handleCategorySubmit} className="space-y-4">
          <div>
            <label htmlFor="cat-name" className="mb-1 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
              Name *
            </label>
            <input
              id="cat-name"
              type="text"
              required
              autoFocus
              value={name}
              onChange={(e) => {
                const val = e.target.value;
                setName(val);
                if (!slugTouched) setSlug(slugify(val));
              }}
              placeholder="e.g. Mobile Phones"
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900 dark:border-zinc-700 dark:text-zinc-100 dark:focus:border-zinc-400"
            />
          </div>

          <div>
            <label htmlFor="cat-slug" className="mb-1 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
              Slug *
            </label>
            <input
              id="cat-slug"
              type="text"
              required
              value={slug}
              onChange={(e) => {
                setSlugTouched(true);
                setSlug(e.target.value);
              }}
              placeholder="mobile-phones"
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 font-mono text-sm text-zinc-900 outline-none focus:border-zinc-900 dark:border-zinc-700 dark:text-zinc-100 dark:focus:border-zinc-400"
            />
          </div>

          <div>
            <label htmlFor="cat-parent" className="mb-1 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
              Parent Category
            </label>
            <select
              id="cat-parent"
              value={parentId}
              onChange={(e) => setParentId(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-zinc-400"
            >
              <option value="">None (Top-level)</option>
              {categories
                .filter((c) => c.id !== editingId)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
            </select>
          </div>

          <div>
            <label htmlFor="cat-image" className="mb-1 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
              Image URL
            </label>
            <input
              id="cat-image"
              type="url"
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              placeholder="https://res.cloudinary.com/..."
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900 dark:border-zinc-700 dark:text-zinc-100 dark:focus:border-zinc-400"
            />
          </div>

          <div className="flex items-center gap-2">
            <input
              id="cat-active"
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 rounded border-zinc-300 accent-zinc-900 dark:border-zinc-700"
            />
            <label htmlFor="cat-active" className="text-sm text-zinc-700 dark:text-zinc-300">
              Active on storefront
            </label>
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-zinc-200 pt-4 dark:border-zinc-800">
            <button
              type="button"
              disabled={savingCategory}
              onClick={closeCategoryModal}
              className="rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingCategory}
              className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
            >
              {savingCategory
                ? "Saving..."
                : editingId
                  ? "Update Category"
                  : "Create Category"}
            </button>
          </div>
        </form>
      </AdminModal>

      {/* Spec Templates Manager for Selected Category */}
      <section className="rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-200 pb-4 dark:border-zinc-800">
          <div>
            <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
              Spec Template Manager
              {selectedCategory ? `: ${selectedCategory.name}` : ""}
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Define grouped specification keys (e.g. Display / Screen Size) that appear on
              all products in this category.
            </p>
          </div>

          {categories.length > 0 && (
            <div className="flex items-center gap-2">
              <label htmlFor="spec-cat-select" className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                Category:
              </label>
              <select
                id="spec-cat-select"
                value={selectedId}
                onChange={(e) => setSelectedId(e.target.value)}
                className="rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-sm text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {selectedCategory ? (
          <div className="mt-4 space-y-5">
            <form
              onSubmit={handleAddSpec}
              className="grid gap-3 sm:grid-cols-4 sm:items-end"
            >
              <div>
                <label htmlFor="spec-group" className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Group *
                </label>
                <input
                  id="spec-group"
                  type="text"
                  required
                  value={specGroup}
                  onChange={(e) => setSpecGroup(e.target.value)}
                  placeholder="e.g. Display"
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900 dark:border-zinc-700 dark:text-zinc-100"
                />
              </div>
              <div>
                <label htmlFor="spec-key" className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Key Name *
                </label>
                <input
                  id="spec-key"
                  type="text"
                  required
                  value={specKeyName}
                  onChange={(e) => setSpecKeyName(e.target.value)}
                  placeholder="e.g. Screen Size"
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900 dark:border-zinc-700 dark:text-zinc-100"
                />
              </div>
              <div>
                <label htmlFor="spec-order" className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Sort Order
                </label>
                <input
                  id="spec-order"
                  type="number"
                  min={0}
                  value={specSortOrder}
                  onChange={(e) => setSpecSortOrder(e.target.value)}
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900 dark:border-zinc-700 dark:text-zinc-100"
                />
              </div>
              <button
                type="submit"
                disabled={savingSpec}
                className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
              >
                {savingSpec ? "Adding..." : "+ Add Spec Key"}
              </button>
            </form>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead className="border-b border-zinc-200 bg-zinc-50 text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:border-zinc-800 dark:bg-zinc-800/60 dark:text-zinc-400">
                  <tr>
                    <th className="px-4 py-2.5">Order</th>
                    <th className="px-4 py-2.5">Group</th>
                    <th className="px-4 py-2.5">Key Name</th>
                    <th className="px-4 py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {selectedCategory.specTemplates.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-4 py-6 text-center text-zinc-500 dark:text-zinc-400">
                        No spec keys defined for {selectedCategory.name} yet.
                      </td>
                    </tr>
                  ) : (
                    selectedCategory.specTemplates.map((spec) => (
                      <tr key={spec.id}>
                        <td className="px-4 py-2.5 text-zinc-500 dark:text-zinc-400">{spec.sortOrder}</td>
                        <td className="px-4 py-2.5 font-medium text-zinc-900 dark:text-zinc-100">{spec.group}</td>
                        <td className="px-4 py-2.5 text-zinc-700 dark:text-zinc-300">{spec.keyName}</td>
                        <td className="px-4 py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => handleDeleteSpec(spec.id)}
                            className="rounded border border-red-200 px-2.5 py-1 text-xs font-medium text-red-600 hover:bg-red-50 dark:border-red-800/60 dark:text-red-400 dark:hover:bg-red-950/60"
                          >
                            Remove
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <p className="mt-4 text-sm text-zinc-500 dark:text-zinc-400">
            Create or select a category to manage its spec templates.
          </p>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Category"
        description={`Are you sure you want to delete "${deleteTarget?.name ?? ""}"? Its spec templates will also be removed.`}
        confirmLabel="Delete Category"
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDeleteCategory}
      />
    </div>
  );
}
