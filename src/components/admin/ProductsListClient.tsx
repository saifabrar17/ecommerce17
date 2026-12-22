"use client";

import { useMemo, useState } from "react";
import { formatBdt } from "@/lib/admin-utils";
import { AdminModal } from "@/components/admin/AdminModal";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import {
  type CategoryOption,
  type InitialProductData,
  ProductForm,
} from "@/components/admin/ProductForm";
import { useToast } from "@/components/admin/ToastProvider";

export interface ProductListRow {
  id: string;
  name: string;
  slug: string;
  productCode: string;
  regularPrice: number;
  salePrice: number | null;
  fulfillmentMode: "IN_STOCK" | "PRE_BOOK" | "OUT_OF_STOCK";
  isPublished: boolean;
  isFeatured: boolean;
  brand: { id: string; name: string };
  category: { id: string; name: string };
  variants: Array<{
    id: string;
    sku: string;
    label: string;
    stockQty: number;
  }>;
  media: Array<{ url: string; type: "IMAGE" | "VIDEO" }>;
}

interface FilterOption {
  id: string;
  name: string;
}

interface ProductsListClientProps {
  initialProducts: ProductListRow[];
  categories: CategoryOption[];
  brands: FilterOption[];
}

const MODE_BADGE: Record<ProductListRow["fulfillmentMode"], string> = {
  IN_STOCK: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300",
  PRE_BOOK: "bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300",
  OUT_OF_STOCK: "bg-red-100 text-red-700 dark:bg-red-900/50 dark:text-red-400",
};

export function ProductsListClient({
  initialProducts,
  categories,
  brands,
}: ProductsListClientProps) {
  const toast = useToast();
  const [products, setProducts] = useState<ProductListRow[]>(initialProducts);
  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [brandId, setBrandId] = useState("");
  const [mode, setMode] = useState("");
  const [publishedFilter, setPublishedFilter] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<ProductListRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [editingProduct, setEditingProduct] = useState<InitialProductData | null>(null);
  const [modalKey, setModalKey] = useState(0);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryId && p.category.id !== categoryId) return false;
      if (brandId && p.brand.id !== brandId) return false;
      if (mode && p.fulfillmentMode !== mode) return false;
      if (publishedFilter === "true" && !p.isPublished) return false;
      if (publishedFilter === "false" && p.isPublished) return false;
      if (q) {
        const matchesName = p.name.toLowerCase().includes(q);
        const matchesCode = p.productCode.toLowerCase().includes(q);
        const matchesSku = p.variants.some((v) =>
          v.sku.toLowerCase().includes(q)
        );
        if (!matchesName && !matchesCode && !matchesSku) return false;
      }
      return true;
    });
  }, [products, search, categoryId, brandId, mode, publishedFilter]);

  function closeModal() {
    setModalOpen(false);
    setLoadingDetail(false);
    setEditingProduct(null);
  }

  function openCreateModal() {
    setEditingProduct(null);
    setLoadingDetail(false);
    setModalKey((k) => k + 1);
    setModalOpen(true);
  }

  async function openEditModal(product: ProductListRow) {
    setEditingProduct(null);
    setModalOpen(true);
    setLoadingDetail(true);
    try {
      const res = await fetch(`/api/admin/products/${product.id}`);
      const data = await res.json();
      if (!res.ok || !data.product) {
        toast.error(data.error ?? "Failed to load product details.");
        closeModal();
        return;
      }
      const p = data.product;
      setEditingProduct({
        id: p.id,
        name: p.name,
        slug: p.slug,
        productCode: p.productCode,
        brandId: p.brandId,
        categoryId: p.categoryId,
        regularPrice: p.regularPrice,
        salePrice: p.salePrice ?? null,
        keyFeatures: p.keyFeatures ?? [],
        description: p.description ?? "",
        warrantyInfo: p.warrantyInfo ?? null,
        authenticityNote: p.authenticityNote ?? null,
        fulfillmentMode: p.fulfillmentMode,
        preBookEtaText: p.preBookEtaText ?? null,
        isPublished: p.isPublished,
        isFeatured: p.isFeatured,
        variants: (p.variants ?? []).map((v: Record<string, unknown>) => ({
          id: String(v.id),
          sku: String(v.sku),
          label: String(v.label),
          priceOverride: v.priceOverride != null ? Number(v.priceOverride) : null,
          stockQty: Number(v.stockQty ?? 0),
          preBookLimit: v.preBookLimit != null ? Number(v.preBookLimit) : null,
          requiresSerial: Boolean(v.requiresSerial),
          warrantyMonths: Number(v.warrantyMonths ?? 0),
          costRmb: v.costRmb != null ? String(v.costRmb) : null,
          exchangeRate: v.exchangeRate != null ? String(v.exchangeRate) : null,
          shippingCostBdt: Number(v.shippingCostBdt ?? 0),
          otherCostBdt: Number(v.otherCostBdt ?? 0),
        })),
        specValues: (p.specValues ?? []).map((s: { templateId: string; value: string }) => ({
          templateId: s.templateId,
          value: s.value,
        })),
        media: (p.media ?? []).map((m: Record<string, unknown>) => ({
          id: String(m.id),
          type: m.type as "IMAGE" | "VIDEO",
          url: String(m.url),
          provider: m.provider as "CLOUDINARY" | "R2" | "S3",
          publicId: m.publicId != null ? String(m.publicId) : null,
          isPrimary: Boolean(m.isPrimary),
        })),
      });
      setModalKey((k) => k + 1);
    } catch {
      toast.error("Network error while loading product details.");
      closeModal();
    } finally {
      setLoadingDetail(false);
    }
  }

  async function refreshProducts() {
    try {
      const res = await fetch("/api/admin/products");
      const data = await res.json();
      if (res.ok && Array.isArray(data.products)) {
        setProducts(data.products);
      }
    } catch {
      toast.error("Failed to refresh products list.");
    }
  }

  async function handleProductSaved() {
    closeModal();
    await refreshProducts();
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/admin/products/${deleteTarget.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Failed to delete product.");
      } else {
        setProducts((prev) => prev.filter((p) => p.id !== deleteTarget.id));
        toast.success(`Deleted "${deleteTarget.name}".`);
      }
    } catch {
      toast.error("Network error while deleting product.");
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
            Products ({filtered.length})
          </h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Manage products, variants, RMB-to-BDT landed costs, specs, and Cloudinary media.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
        >
          + Add New
        </button>
      </div>

      {/* Search & Filters */}
      <search>
        <div className="grid gap-3 rounded-xl border border-zinc-200 bg-white p-4 shadow-xs sm:grid-cols-2 lg:grid-cols-5 dark:border-zinc-800 dark:bg-zinc-900">
          <div>
            <label htmlFor="prod-search" className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
              Search Name / SKU
            </label>
            <input
              id="prod-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search products..."
              className="w-full rounded-lg border border-zinc-300 px-3 py-1.5 text-sm text-zinc-900 dark:border-zinc-700 dark:text-zinc-100"
            />
          </div>

          <div>
            <label htmlFor="prod-cat" className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
              Category
            </label>
            <select
              id="prod-cat"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-sm text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
            >
              <option value="">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="prod-brand" className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
              Brand
            </label>
            <select
              id="prod-brand"
              value={brandId}
              onChange={(e) => setBrandId(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-sm text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
            >
              <option value="">All Brands</option>
              {brands.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="prod-mode" className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
              Fulfillment Mode
            </label>
            <select
              id="prod-mode"
              value={mode}
              onChange={(e) => setMode(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-sm text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
            >
              <option value="">All Modes</option>
              <option value="IN_STOCK">IN_STOCK</option>
              <option value="PRE_BOOK">PRE_BOOK</option>
              <option value="OUT_OF_STOCK">OUT_OF_STOCK</option>
            </select>
          </div>

          <div>
            <label htmlFor="prod-pub" className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
              Published
            </label>
            <select
              id="prod-pub"
              value={publishedFilter}
              onChange={(e) => setPublishedFilter(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-sm text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
            >
              <option value="">All</option>
              <option value="true">Published</option>
              <option value="false">Draft</option>
            </select>
          </div>
        </div>
      </search>

      {/* Table */}
      <div className="rounded-xl border border-zinc-200 bg-white shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
        <div
          tabIndex={0}
          role="region"
          aria-label="Products catalog table"
          className="max-h-[640px] overflow-auto"
        >
          <table className="w-full border-collapse text-left text-sm">
            <thead className="sticky top-0 z-10 border-b border-zinc-200 bg-zinc-50 text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:border-zinc-800 dark:bg-zinc-800/60 dark:text-zinc-400">
              <tr>
                <th className="px-4 py-3">Product</th>
                <th className="px-4 py-3">Category / Brand</th>
                <th className="px-4 py-3">Price</th>
                <th className="px-4 py-3">Stock</th>
                <th className="px-4 py-3">Mode</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-zinc-500 dark:text-zinc-400">
                    No matching products found.
                  </td>
                </tr>
              ) : (
                filtered.map((p) => {
                  const totalStock = p.variants.reduce((sum, v) => sum + v.stockQty, 0);
                  const thumb = p.media[0];
                  return (
                    <tr key={p.id} className="hover:bg-zinc-50/70 dark:hover:bg-zinc-800/50">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          {thumb && thumb.type === "IMAGE" ? (
                            <img
                              src={thumb.url}
                              alt={p.name}
                              className="h-11 w-11 shrink-0 rounded-lg border border-zinc-200 object-cover bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-800"
                            />
                          ) : (
                            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-100 text-xs font-medium text-zinc-400 dark:border-zinc-800 dark:bg-zinc-800 dark:text-zinc-500">
                              No img
                            </div>
                          )}
                          <div className="min-w-0">
                            <button
                              type="button"
                              onClick={() => openEditModal(p)}
                              className="block truncate text-left font-medium text-zinc-900 hover:underline dark:text-zinc-100"
                            >
                              {p.name}
                            </button>
                            <div className="font-mono text-xs text-zinc-500 dark:text-zinc-400">
                              {p.productCode} • {p.variants.length} var
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-zinc-700 dark:text-zinc-300">
                        <div>{p.category.name}</div>
                        <div className="text-xs text-zinc-500 dark:text-zinc-400">{p.brand.name}</div>
                      </td>
                      <td className="px-4 py-3">
                        {p.salePrice ? (
                          <div>
                            <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                              {formatBdt(p.salePrice)}
                            </span>
                            <span className="ml-1.5 text-xs text-zinc-400 line-through dark:text-zinc-500">
                              {formatBdt(p.regularPrice)}
                            </span>
                          </div>
                        ) : (
                          <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                            {formatBdt(p.regularPrice)}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 font-medium text-zinc-800 dark:text-zinc-200">
                        {totalStock}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${MODE_BADGE[p.fulfillmentMode]}`}
                        >
                          {p.fulfillmentMode}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                            p.isPublished
                              ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                              : "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400"
                          }`}
                        >
                          {p.isPublished ? "Published" : "Draft"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => openEditModal(p)}
                            className="rounded border border-zinc-200 px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(p)}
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
      </div>

      <AdminModal
        open={modalOpen}
        title={editingProduct ? `Edit Product: ${editingProduct.name}` : "Add New Product"}
        description={
          editingProduct
            ? "Update product details, variants, landed costing, specifications, and media."
            : "Create a new product with variants, landed costing, specifications, and media."
        }
        size="xl"
        busy={loadingDetail}
        onClose={closeModal}
      >
        {loadingDetail ? (
          <div className="flex items-center justify-center py-16 text-sm text-zinc-500 dark:text-zinc-400">
            Loading product details...
          </div>
        ) : (
          <ProductForm
            key={modalKey}
            embedded
            categories={categories}
            brands={brands}
            initialProduct={editingProduct ?? undefined}
            onSaved={handleProductSaved}
            onCancel={closeModal}
          />
        )}
      </AdminModal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Product"
        description={`Are you sure you want to delete "${deleteTarget?.name ?? ""}"? This will also remove its variants and media.`}
        confirmLabel="Delete Product"
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
