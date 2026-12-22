"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  calculateLandedCostBdt,
  calculateMarginPercent,
  formatBdt,
  slugify,
} from "@/lib/admin-utils";
import { useToast } from "@/components/admin/ToastProvider";

function RequiredMark() {
  return (
    <span className="ml-0.5 text-red-600 dark:text-red-400" aria-hidden="true">
      *
    </span>
  );
}

export interface CategoryOption {
  id: string;
  name: string;
  specTemplates: Array<{
    id: string;
    group: string;
    keyName: string;
    sortOrder: number;
  }>;
}

export interface BrandOption {
  id: string;
  name: string;
}

export interface VariantDraft {
  id?: string;
  sku: string;
  label: string;
  priceOverride: string;
  stockQty: string;
  preBookLimit: string;
  requiresSerial: boolean;
  warrantyMonths: string;
  costRmb: string;
  exchangeRate: string;
  shippingCostBdt: string;
  otherCostBdt: string;
}

export interface MediaDraft {
  id?: string;
  type: "IMAGE" | "VIDEO";
  url: string;
  provider: "CLOUDINARY" | "R2" | "S3";
  publicId: string | null;
  isPrimary: boolean;
}

export interface InitialProductData {
  id: string;
  name: string;
  slug: string;
  productCode: string;
  brandId: string;
  categoryId: string;
  regularPrice: number;
  salePrice: number | null;
  keyFeatures: string[];
  description: string;
  warrantyInfo: string | null;
  authenticityNote: string | null;
  fulfillmentMode: "IN_STOCK" | "PRE_BOOK" | "OUT_OF_STOCK";
  preBookEtaText: string | null;
  isPublished: boolean;
  isFeatured: boolean;
  variants: Array<{
    id: string;
    sku: string;
    label: string;
    priceOverride: number | null;
    stockQty: number;
    preBookLimit: number | null;
    requiresSerial: boolean;
    warrantyMonths: number;
    costRmb: string | null;
    exchangeRate: string | null;
    shippingCostBdt: number;
    otherCostBdt: number;
  }>;
  specValues: Array<{
    templateId: string;
    value: string;
  }>;
  media: Array<{
    id: string;
    type: "IMAGE" | "VIDEO";
    url: string;
    provider: "CLOUDINARY" | "R2" | "S3";
    publicId: string | null;
    isPrimary: boolean;
  }>;
}

interface ProductFormProps {
  categories: CategoryOption[];
  brands: BrandOption[];
  initialProduct?: InitialProductData;
  embedded?: boolean;
  onSaved?: () => void | Promise<void>;
  onCancel?: () => void;
}

type TabKey = "basic" | "content" | "variants" | "specs" | "media";

const TABS: Array<{ key: TabKey; label: string }> = [
  { key: "basic", label: "Basic Info" },
  { key: "content", label: "Content" },
  { key: "variants", label: "Variants & Landed Cost" },
  { key: "specs", label: "Specifications" },
  { key: "media", label: "Media (Cloudinary)" },
];

function createEmptyVariant(): VariantDraft {
  return {
    sku: "",
    label: "Standard",
    priceOverride: "",
    stockQty: "0",
    preBookLimit: "",
    requiresSerial: false,
    warrantyMonths: "0",
    costRmb: "",
    exchangeRate: "17.50",
    shippingCostBdt: "0",
    otherCostBdt: "0",
  };
}

export function ProductForm({
  categories,
  brands,
  initialProduct,
  embedded = false,
  onSaved,
  onCancel,
}: ProductFormProps) {
  const router = useRouter();
  const toast = useToast();
  const isEditing = Boolean(initialProduct);

  const [activeTab, setActiveTab] = useState<TabKey>("basic");

  // Basic Info
  const [name, setName] = useState(initialProduct?.name ?? "");
  const [slug, setSlug] = useState(initialProduct?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(Boolean(initialProduct));
  const [productCode, setProductCode] = useState(initialProduct?.productCode ?? "");
  const [categoryId, setCategoryId] = useState(
    initialProduct?.categoryId ?? categories[0]?.id ?? ""
  );
  const [brandId, setBrandId] = useState(
    initialProduct?.brandId ?? brands[0]?.id ?? ""
  );
  const [regularPrice, setRegularPrice] = useState(
    initialProduct ? String(initialProduct.regularPrice) : ""
  );
  const [salePrice, setSalePrice] = useState(
    initialProduct?.salePrice ? String(initialProduct.salePrice) : ""
  );
  const [fulfillmentMode, setFulfillmentMode] = useState<
    "IN_STOCK" | "PRE_BOOK" | "OUT_OF_STOCK"
  >(initialProduct?.fulfillmentMode ?? "IN_STOCK");
  const [preBookEtaText, setPreBookEtaText] = useState(
    initialProduct?.preBookEtaText ?? ""
  );
  const [isPublished, setIsPublished] = useState(
    initialProduct?.isPublished ?? true
  );
  const [isFeatured, setIsFeatured] = useState(
    initialProduct?.isFeatured ?? false
  );

  // Content
  const [keyFeatures, setKeyFeatures] = useState<string[]>(
    initialProduct?.keyFeatures?.length
      ? initialProduct.keyFeatures
      : ["", "", "", ""]
  );
  const [description, setDescription] = useState(initialProduct?.description ?? "");
  const [warrantyInfo, setWarrantyInfo] = useState(
    initialProduct?.warrantyInfo ?? ""
  );
  const [authenticityNote, setAuthenticityNote] = useState(
    initialProduct?.authenticityNote ?? ""
  );

  // Variants
  const [variants, setVariants] = useState<VariantDraft[]>(
    initialProduct?.variants?.length
      ? initialProduct.variants.map((v) => ({
          id: v.id,
          sku: v.sku,
          label: v.label,
          priceOverride: v.priceOverride ? String(v.priceOverride) : "",
          stockQty: String(v.stockQty),
          preBookLimit: v.preBookLimit != null ? String(v.preBookLimit) : "",
          requiresSerial: v.requiresSerial,
          warrantyMonths: String(v.warrantyMonths),
          costRmb: v.costRmb ?? "",
          exchangeRate: v.exchangeRate ?? "17.50",
          shippingCostBdt: String(v.shippingCostBdt),
          otherCostBdt: String(v.otherCostBdt),
        }))
      : [createEmptyVariant()]
  );

  // Specs
  const [specMap, setSpecMap] = useState<Record<string, string>>(() => {
    const map: Record<string, string> = {};
    for (const sv of initialProduct?.specValues ?? []) {
      map[sv.templateId] = sv.value;
    }
    return map;
  });

  // Media
  const [media, setMedia] = useState<MediaDraft[]>(
    initialProduct?.media?.map((m) => ({
      id: m.id,
      type: m.type,
      url: m.url,
      provider: m.provider,
      publicId: m.publicId,
      isPrimary: m.isPrimary,
    })) ?? []
  );
  const [uploading, setUploading] = useState(false);
  const [manualMediaUrl, setManualMediaUrl] = useState("");
  const [manualMediaType, setManualMediaType] = useState<"IMAGE" | "VIDEO">("IMAGE");

  const [saving, setSaving] = useState(false);

  const selectedCategory = useMemo(
    () => categories.find((c) => c.id === categoryId) ?? null,
    [categories, categoryId]
  );

  const groupedSpecs = useMemo(() => {
    const groups = new Map<string, CategoryOption["specTemplates"]>();
    for (const spec of selectedCategory?.specTemplates ?? []) {
      const list = groups.get(spec.group) ?? [];
      list.push(spec);
      groups.set(spec.group, list);
    }
    return Array.from(groups.entries());
  }, [selectedCategory]);

  function updateVariant(idx: number, patch: Partial<VariantDraft>) {
    setVariants((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, ...patch } : item))
    );
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    setUploading(true);

    try {
      const uploaded: MediaDraft[] = [];
      for (const file of files) {
        const formData = new FormData();
        formData.append("file", file);
        formData.append("folder", "buynify/products");

        const res = await fetch("/api/admin/media", {
          method: "POST",
          body: formData,
        });
        const data = await res.json();
        if (!res.ok) {
          toast.error(data.error ?? `Failed to upload ${file.name}`);
          break;
        }
        uploaded.push({
          type: data.media.type,
          url: data.media.url,
          provider: data.media.provider,
          publicId: data.media.publicId,
          isPrimary: false,
        });
      }

      if (uploaded.length > 0) {
        setMedia((prev) => {
          const combined = [...prev, ...uploaded];
          if (!combined.some((m) => m.isPrimary) && combined.length > 0) {
            combined[0].isPrimary = true;
          }
          return combined;
        });
        toast.success(`Uploaded ${uploaded.length} file(s) to Cloudinary.`);
      }
    } catch {
      toast.error("Network error while uploading media.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  function handleAddManualMedia() {
    const url = manualMediaUrl.trim();
    if (!url) return;
    setMedia((prev) => {
      const next = [
        ...prev,
        {
          type: manualMediaType,
          url,
          provider: "CLOUDINARY" as const,
          publicId: null,
          isPrimary: prev.length === 0,
        },
      ];
      return next;
    });
    setManualMediaUrl("");
  }

  async function handleRemoveMedia(idx: number) {
    const target = media[idx];
    if (!target) return;

    if (target.provider === "CLOUDINARY" && target.publicId) {
      try {
        await fetch("/api/admin/media", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            publicId: target.publicId,
            resourceType: target.type,
            mediaId: target.id,
          }),
        });
      } catch {
        // Non-blocking cleanup
      }
    }

    setMedia((prev) => {
      const next = prev.filter((_, i) => i !== idx);
      if (next.length > 0 && !next.some((m) => m.isPrimary)) {
        next[0].isPrimary = true;
      }
      return next;
    });
  }

  function moveMedia(idx: number, direction: -1 | 1) {
    setMedia((prev) => {
      const nextIdx = idx + direction;
      if (nextIdx < 0 || nextIdx >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(nextIdx, 0, item);
      return copy;
    });
  }

  function setPrimaryMedia(idx: number) {
    setMedia((prev) =>
      prev.map((m, i) => ({
        ...m,
        isPrimary: i === idx,
      }))
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    if (!name.trim()) {
      setActiveTab("basic");
      toast.error("Product Name is required.");
      return;
    }

    const computedSlug = slug.trim() || slugify(name);
    if (!computedSlug) {
      setActiveTab("basic");
      toast.error("A valid Slug is required.");
      return;
    }

    if (!productCode.trim()) {
      setActiveTab("basic");
      toast.error("Product Code (SKU) is required.");
      return;
    }

    if (!categoryId) {
      setActiveTab("basic");
      toast.error("Category is required.");
      return;
    }

    if (!brandId) {
      setActiveTab("basic");
      toast.error("Brand is required.");
      return;
    }

    const regPriceNum = Number(regularPrice);
    if (!regularPrice.trim() || !Number.isFinite(regPriceNum) || regPriceNum <= 0) {
      setActiveTab("basic");
      toast.error("Regular Price (BDT) must be greater than 0.");
      return;
    }

    if (salePrice.trim() && Number(salePrice) > regPriceNum) {
      setActiveTab("basic");
      toast.error("Sale Price cannot exceed Regular Price.");
      return;
    }

    if (!description.trim()) {
      setActiveTab("content");
      toast.error("Detailed Description is required.");
      return;
    }

    if (variants.length === 0 || variants.some((v) => !v.label.trim() || !v.sku.trim())) {
      setActiveTab("variants");
      toast.error("Every variant must have a Label and SKU.");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        slug: computedSlug,
        productCode: productCode.trim(),
        brandId,
        categoryId,
        regularPrice: regPriceNum,
        salePrice: salePrice.trim() ? Number(salePrice) : null,
        keyFeatures: keyFeatures.map((k) => k.trim()).filter(Boolean),
        description: description.trim(),
        warrantyInfo: warrantyInfo.trim() || null,
        authenticityNote: authenticityNote.trim() || null,
        fulfillmentMode,
        preBookEtaText: preBookEtaText.trim() || null,
        isPublished,
        isFeatured,
        variants: variants.map((v) => ({
          ...(v.id ? { id: v.id } : {}),
          sku: v.sku.trim(),
          label: v.label.trim(),
          priceOverride: v.priceOverride.trim() ? Number(v.priceOverride) : null,
          stockQty: Number(v.stockQty) || 0,
          preBookLimit: v.preBookLimit.trim() ? Number(v.preBookLimit) : null,
          requiresSerial: v.requiresSerial,
          warrantyMonths: Number(v.warrantyMonths) || 0,
          costRmb: v.costRmb.trim() ? Number(v.costRmb) : null,
          exchangeRate: v.exchangeRate.trim() ? Number(v.exchangeRate) : null,
          shippingCostBdt: Number(v.shippingCostBdt) || 0,
          otherCostBdt: Number(v.otherCostBdt) || 0,
        })),
        specValues: (selectedCategory?.specTemplates ?? [])
          .map((t) => ({
            templateId: t.id,
            value: (specMap[t.id] ?? "").trim(),
          }))
          .filter((s) => s.value.length > 0),
        media: media.map((m, idx) => ({
          ...(m.id ? { id: m.id } : {}),
          type: m.type,
          url: m.url,
          provider: m.provider,
          publicId: m.publicId,
          isPrimary: m.isPrimary,
          sortOrder: idx,
        })),
      };

      const url = isEditing
        ? `/api/admin/products/${initialProduct!.id}`
        : "/api/admin/products";
      const method = isEditing ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (!res.ok) {
        toast.error(data.error ?? "Failed to save product.");
        return;
      }

      toast.success(
        isEditing ? "Product updated successfully." : "Product created successfully."
      );
      if (onSaved) {
        await onSaved();
      } else {
        router.push("/admin/products");
        router.refresh();
      }
    } catch {
      toast.error("Network error while saving product.");
    } finally {
      setSaving(false);
    }
  }

  const baseSellingPrice = Number(salePrice || regularPrice || 0);

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6">
      {!embedded && (
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Link
              href="/admin/products"
              className="text-xs font-medium text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
            >
              &larr; Back to Products
            </Link>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
              {isEditing ? `Edit: ${initialProduct?.name}` : "Create New Product"}
            </h1>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-zinc-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
          >
            {saving ? "Saving..." : isEditing ? "Save Changes" : "Create Product"}
          </button>
        </div>
      )}

      {/* Tab Bar */}
      <div className="rounded-xl border border-zinc-200 bg-white shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
        <div
          role="tablist"
          aria-label="Product editor sections"
          className="flex overflow-x-auto border-b border-zinc-200 px-2 dark:border-zinc-800"
        >
          {TABS.map((tab) => {
            const selected = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                id={`tab-${tab.key}`}
                aria-selected={selected}
                onClick={() => setActiveTab(tab.key)}
                className={`relative shrink-0 px-4 py-3.5 text-sm font-medium transition-colors ${
                  selected
                    ? "text-zinc-900 after:absolute after:inset-x-2 after:bottom-0 after:border-b-2 after:border-zinc-900 dark:text-zinc-100"
                    : "text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Tab 1: Basic Info */}
        <div
          role="tabpanel"
          aria-labelledby="tab-basic"
          hidden={activeTab !== "basic"}
          className="p-6"
        >
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="p-name" className="mb-1 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                Product Name
                <RequiredMark />
              </label>
              <input
                id="p-name"
                type="text"
                required
                value={name}
                onChange={(e) => {
                  const val = e.target.value;
                  setName(val);
                  if (!slugTouched) setSlug(slugify(val));
                }}
                placeholder="e.g. Xiaomi 14 Ultra 5G (CN/Global)"
                className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900 dark:border-zinc-700 dark:text-zinc-100"
              />
            </div>

            <div>
              <label htmlFor="p-slug" className="mb-1 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                Slug
                <RequiredMark />
              </label>
              <input
                id="p-slug"
                type="text"
                required
                value={slug}
                onChange={(e) => {
                  setSlugTouched(true);
                  setSlug(e.target.value);
                }}
                className="w-full rounded-lg border border-zinc-300 px-3 py-2 font-mono text-sm text-zinc-900 dark:border-zinc-700 dark:text-zinc-100"
              />
            </div>

            <div>
              <label htmlFor="p-code" className="mb-1 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                Product Code (SKU)
                <RequiredMark />
              </label>
              <input
                id="p-code"
                type="text"
                required
                value={productCode}
                onChange={(e) => setProductCode(e.target.value)}
                placeholder="BNF-XM14U"
                className="w-full rounded-lg border border-zinc-300 px-3 py-2 font-mono text-sm text-zinc-900 dark:border-zinc-700 dark:text-zinc-100"
              />
            </div>

            <div>
              <label htmlFor="p-cat" className="mb-1 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                Category
                <RequiredMark />
              </label>
              <select
                id="p-cat"
                required
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="p-brand" className="mb-1 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                Brand
                <RequiredMark />
              </label>
              <select
                id="p-brand"
                required
                value={brandId}
                onChange={(e) => setBrandId(e.target.value)}
                className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
              >
                {brands.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="p-reg" className="mb-1 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                Regular Price (BDT)
                <RequiredMark />
              </label>
              <input
                id="p-reg"
                type="number"
                min={1}
                required
                value={regularPrice}
                onChange={(e) => setRegularPrice(e.target.value)}
                className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900 dark:border-zinc-700 dark:text-zinc-100"
              />
            </div>

            <div>
              <label htmlFor="p-sale" className="mb-1 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                Sale Price (BDT)
              </label>
              <input
                id="p-sale"
                type="number"
                min={1}
                value={salePrice}
                onChange={(e) => setSalePrice(e.target.value)}
                placeholder="Optional discounted price"
                className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900 dark:border-zinc-700 dark:text-zinc-100"
              />
            </div>

            <div>
              <label htmlFor="p-mode" className="mb-1 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                Fulfillment Mode
                <RequiredMark />
              </label>
              <select
                id="p-mode"
                value={fulfillmentMode}
                onChange={(e) =>
                  setFulfillmentMode(
                    e.target.value as "IN_STOCK" | "PRE_BOOK" | "OUT_OF_STOCK"
                  )
                }
                className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
              >
                <option value="IN_STOCK">IN_STOCK</option>
                <option value="PRE_BOOK">PRE_BOOK</option>
                <option value="OUT_OF_STOCK">OUT_OF_STOCK</option>
              </select>
            </div>

            <div>
              <label htmlFor="p-eta" className="mb-1 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                Pre-Book ETA Text
              </label>
              <input
                id="p-eta"
                type="text"
                value={preBookEtaText}
                onChange={(e) => setPreBookEtaText(e.target.value)}
                placeholder="e.g. 12–18 Days (Air Cargo)"
                className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900 dark:border-zinc-700 dark:text-zinc-100"
              />
            </div>

            <div className="flex flex-wrap gap-6 pt-2 sm:col-span-2">
              <label className="flex items-center gap-2 text-sm text-zinc-700 dark:text-zinc-300">
                <input
                  type="checkbox"
                  checked={isPublished}
                  onChange={(e) => setIsPublished(e.target.checked)}
                  className="h-4 w-4 rounded border-zinc-300 accent-zinc-900 dark:border-zinc-700"
                />
                Published on storefront
              </label>
              <label className="flex items-center gap-2 text-sm text-zinc-700 dark:text-zinc-300">
                <input
                  type="checkbox"
                  checked={isFeatured}
                  onChange={(e) => setIsFeatured(e.target.checked)}
                  className="h-4 w-4 rounded border-zinc-300 accent-zinc-900 dark:border-zinc-700"
                />
                Featured product
              </label>
            </div>
          </div>
        </div>

        {/* Tab 2: Content */}
        <div
          role="tabpanel"
          aria-labelledby="tab-content"
          hidden={activeTab !== "content"}
          className="space-y-5 p-6"
        >
          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                Key Features (4–6 concise bullets)
              </span>
              {keyFeatures.length < 8 && (
                <button
                  type="button"
                  onClick={() => setKeyFeatures((prev) => [...prev, ""])}
                  className="rounded border border-zinc-300 px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                >
                  + Add Bullet
                </button>
              )}
            </div>
            <div className="space-y-2">
              {keyFeatures.map((feat, idx) => (
                <div key={idx} className="flex gap-2">
                  <input
                    type="text"
                    value={feat}
                    onChange={(e) =>
                      setKeyFeatures((prev) =>
                        prev.map((item, i) => (i === idx ? e.target.value : item))
                      )
                    }
                    placeholder={`Feature bullet #${idx + 1}`}
                    className="flex-1 rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900 dark:border-zinc-700 dark:text-zinc-100"
                  />
                  {keyFeatures.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setKeyFeatures((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="rounded-lg border border-zinc-200 px-3 text-xs text-zinc-500 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-800"
                    >
                      Remove
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="p-desc" className="mb-1 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
              Detailed Description
              <RequiredMark />
            </label>
            <textarea
              id="p-desc"
              rows={6}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Write detailed product overview, box contents, and China/Global version notes..."
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900 dark:border-zinc-700 dark:text-zinc-100"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="p-warranty" className="mb-1 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                Warranty Info
              </label>
              <input
                id="p-warranty"
                type="text"
                value={warrantyInfo}
                onChange={(e) => setWarrantyInfo(e.target.value)}
                placeholder="e.g. 12 Months Official/Seller Warranty"
                className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900 dark:border-zinc-700 dark:text-zinc-100"
              />
            </div>
            <div>
              <label htmlFor="p-auth" className="mb-1 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                Authenticity Note
              </label>
              <input
                id="p-auth"
                type="text"
                value={authenticityNote}
                onChange={(e) => setAuthenticityNote(e.target.value)}
                placeholder="e.g. 100% Authentic Sealed Box from China"
                className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900 dark:border-zinc-700 dark:text-zinc-100"
              />
            </div>
          </div>
        </div>

        {/* Tab 3: Variants & Landed Costing */}
        <div
          role="tabpanel"
          aria-labelledby="tab-variants"
          hidden={activeTab !== "variants"}
          className="space-y-5 p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Variants &amp; Admin Landed Cost Calculator (RMB &rarr; BDT)
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Costing fields are admin-only and hidden from the public storefront.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setVariants((prev) => [...prev, createEmptyVariant()])}
              className="rounded-lg border border-zinc-300 px-3 py-1.5 text-xs font-medium text-zinc-800 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              + Add Variant
            </button>
          </div>

          <div className="space-y-4">
            {variants.map((v, idx) => {
              const landedCost = calculateLandedCostBdt({
                costRmb: Number(v.costRmb) || 0,
                exchangeRate: Number(v.exchangeRate) || 0,
                shippingCostBdt: Number(v.shippingCostBdt) || 0,
                otherCostBdt: Number(v.otherCostBdt) || 0,
              });
              const effectiveSell = Number(v.priceOverride || baseSellingPrice || 0);
              const marginPct = calculateMarginPercent(effectiveSell, landedCost);
              const profitBdt = effectiveSell - landedCost;

              return (
                <div
                  key={v.id ?? `new-${idx}`}
                  className="rounded-xl border border-zinc-200 bg-zinc-50/60 p-4 space-y-4 dark:border-zinc-800 dark:bg-zinc-800/40"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                      Variant #{idx + 1}
                    </span>
                    {variants.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setVariants((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="text-xs font-medium text-red-600 hover:underline dark:text-red-400"
                      >
                        Remove Variant
                      </button>
                    )}
                  </div>

                  <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                        Label (Color / Storage / Region)
                        <RequiredMark />
                      </label>
                      <input
                        type="text"
                        required
                        value={v.label}
                        onChange={(e) => updateVariant(idx, { label: e.target.value })}
                        placeholder="Black / 12GB+256GB / Global"
                        className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-900"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                        SKU
                        <RequiredMark />
                      </label>
                      <input
                        type="text"
                        required
                        value={v.sku}
                        onChange={(e) => updateVariant(idx, { sku: e.target.value })}
                        placeholder="SKU-001"
                        className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-1.5 font-mono text-sm dark:border-zinc-700 dark:bg-zinc-900"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                        Price Override (BDT)
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={v.priceOverride}
                        onChange={(e) =>
                          updateVariant(idx, { priceOverride: e.target.value })
                        }
                        placeholder="Optional"
                        className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-900"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                        Stock Qty
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={v.stockQty}
                        onChange={(e) => updateVariant(idx, { stockQty: e.target.value })}
                        className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-900"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                        Warranty (Months)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={v.warrantyMonths}
                        onChange={(e) =>
                          updateVariant(idx, { warrantyMonths: e.target.value })
                        }
                        className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-900"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-6">
                    <label className="flex items-center gap-2 text-xs font-medium text-zinc-700 dark:text-zinc-300">
                      <input
                        type="checkbox"
                        checked={v.requiresSerial}
                        onChange={(e) =>
                          updateVariant(idx, { requiresSerial: e.target.checked })
                        }
                        className="h-4 w-4 rounded border-zinc-300 accent-zinc-900 dark:border-zinc-700"
                      />
                      Requires IMEI / Serial Number tracking
                    </label>
                    <div className="flex items-center gap-2">
                      <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                        Pre-Book Limit:
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={v.preBookLimit}
                        onChange={(e) =>
                          updateVariant(idx, { preBookLimit: e.target.value })
                        }
                        placeholder="Unlimited"
                        className="w-24 rounded-lg border border-zinc-300 bg-white px-2 py-1 text-xs dark:border-zinc-700 dark:bg-zinc-900"
                      />
                    </div>
                  </div>

                  {/* Landed Cost Calculator */}
                  <div className="rounded-lg border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-900">
                    <div className="mb-2 text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                      Landed Cost Calculator (Admin Only)
                    </div>
                    <div className="grid gap-3 sm:grid-cols-4 lg:grid-cols-6">
                      <div>
                        <label className="mb-1 block text-[11px] text-zinc-500 dark:text-zinc-400">
                          Cost (RMB ¥)
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          min={0}
                          value={v.costRmb}
                          onChange={(e) => updateVariant(idx, { costRmb: e.target.value })}
                          placeholder="0.00"
                          className="w-full rounded border border-zinc-300 px-2.5 py-1 text-sm dark:border-zinc-700"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] text-zinc-500 dark:text-zinc-400">
                          Rate (BDT/RMB)
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          min={0}
                          value={v.exchangeRate}
                          onChange={(e) =>
                            updateVariant(idx, { exchangeRate: e.target.value })
                          }
                          placeholder="17.50"
                          className="w-full rounded border border-zinc-300 px-2.5 py-1 text-sm dark:border-zinc-700"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] text-zinc-500 dark:text-zinc-400">
                          Shipping (BDT)
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={v.shippingCostBdt}
                          onChange={(e) =>
                            updateVariant(idx, { shippingCostBdt: e.target.value })
                          }
                          className="w-full rounded border border-zinc-300 px-2.5 py-1 text-sm dark:border-zinc-700"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] text-zinc-500 dark:text-zinc-400">
                          Other/Customs (BDT)
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={v.otherCostBdt}
                          onChange={(e) =>
                            updateVariant(idx, { otherCostBdt: e.target.value })
                          }
                          className="w-full rounded border border-zinc-300 px-2.5 py-1 text-sm dark:border-zinc-700"
                        />
                      </div>
                      <div className="rounded bg-zinc-50 px-3 py-1.5 dark:bg-zinc-800/60">
                        <div className="text-[11px] text-zinc-500 dark:text-zinc-400">Landed Cost</div>
                        <div className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                          {formatBdt(landedCost)}
                        </div>
                      </div>
                      <div className="rounded bg-zinc-50 px-3 py-1.5 dark:bg-zinc-800/60">
                        <div className="text-[11px] text-zinc-500 dark:text-zinc-400">Est. Margin</div>
                        <div
                          className={`text-sm font-bold ${
                            marginPct !== null && marginPct < 10
                              ? "text-red-600 dark:text-red-400"
                              : "text-emerald-700 dark:text-emerald-400"
                          }`}
                        >
                          {marginPct !== null
                            ? `${marginPct}% (${formatBdt(profitBdt)})`
                            : "—"}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Tab 4: Specifications */}
        <div
          role="tabpanel"
          aria-labelledby="tab-specs"
          hidden={activeTab !== "specs"}
          className="space-y-5 p-6"
        >
          {groupedSpecs.length === 0 ? (
            <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-6 text-center text-sm text-zinc-500 dark:border-zinc-800 dark:bg-zinc-800/60 dark:text-zinc-400">
              No spec templates defined for{" "}
              <span className="font-medium text-zinc-800 dark:text-zinc-200">
                {selectedCategory?.name ?? "this category"}
              </span>
              .{" "}
              <Link href="/admin/categories" className="underline">
                Add spec keys in Categories &amp; Specs
              </Link>
              .
            </div>
          ) : (
            groupedSpecs.map(([groupName, templates]) => (
              <fieldset
                key={groupName}
                className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-800"
              >
                <legend className="px-2 text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  {groupName}
                </legend>
                <div className="grid gap-4 sm:grid-cols-2">
                  {templates.map((t) => (
                    <div key={t.id}>
                      <label
                        htmlFor={`spec-${t.id}`}
                        className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                      >
                        {t.keyName}
                      </label>
                      <input
                        id={`spec-${t.id}`}
                        type="text"
                        value={specMap[t.id] ?? ""}
                        onChange={(e) =>
                          setSpecMap((prev) => ({
                            ...prev,
                            [t.id]: e.target.value,
                          }))
                        }
                        placeholder={`Enter ${t.keyName}`}
                        className="w-full rounded-lg border border-zinc-300 px-3 py-1.5 text-sm text-zinc-900 dark:border-zinc-700 dark:text-zinc-100"
                      />
                    </div>
                  ))}
                </div>
              </fieldset>
            ))
          )}
        </div>

        {/* Tab 5: Media */}
        <div
          role="tabpanel"
          aria-labelledby="tab-media"
          hidden={activeTab !== "media"}
          className="space-y-5 p-6"
        >
          <div className="flex flex-col gap-4 rounded-xl border border-dashed border-zinc-300 bg-zinc-50 p-5 sm:flex-row sm:items-center sm:justify-between dark:border-zinc-700 dark:bg-zinc-800/60">
            <div>
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Upload Images &amp; Videos to Cloudinary
              </h2>
              <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                Supports JPG, PNG, WebP (up to 10MB) and MP4/WebM videos (up to 50MB).
              </p>
            </div>
            <label className="inline-flex cursor-pointer items-center justify-center rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200">
              {uploading ? "Uploading..." : "Choose Files"}
              <input
                type="file"
                accept="image/*,video/*"
                multiple
                disabled={uploading}
                onChange={handleFileUpload}
                className="sr-only"
              />
            </label>
          </div>

          {/* Optional direct URL add */}
          <div className="flex flex-wrap items-end gap-2">
            <div className="min-w-[240px] flex-1">
              <label htmlFor="manual-media-url" className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                Or add existing Media URL
              </label>
              <input
                id="manual-media-url"
                type="url"
                value={manualMediaUrl}
                onChange={(e) => setManualMediaUrl(e.target.value)}
                placeholder="https://res.cloudinary.com/..."
                className="w-full rounded-lg border border-zinc-300 px-3 py-1.5 text-sm dark:border-zinc-700"
              />
            </div>
            <select
              aria-label="Media type"
              value={manualMediaType}
              onChange={(e) => setManualMediaType(e.target.value as "IMAGE" | "VIDEO")}
              className="rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-900"
            >
              <option value="IMAGE">Image</option>
              <option value="VIDEO">Video</option>
            </select>
            <button
              type="button"
              onClick={handleAddManualMedia}
              className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              Add URL
            </button>
          </div>

          {media.length === 0 ? (
            <p className="py-6 text-center text-sm text-zinc-500 dark:text-zinc-400">
              No media attached yet.
            </p>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {media.map((m, idx) => (
                <div
                  key={`${m.url}-${idx}`}
                  className={`rounded-xl border p-3 ${
                    m.isPrimary ? "border-zinc-900 bg-zinc-50 dark:bg-zinc-800/60" : "border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900"
                  }`}
                >
                  <div className="relative aspect-video overflow-hidden rounded-lg bg-zinc-100 dark:bg-zinc-800">
                    {m.type === "VIDEO" ? (
                      <video
                        src={m.url}
                        controls
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <img
                        src={m.url}
                        alt={`Product media ${idx + 1}`}
                        className="h-full w-full object-cover"
                      />
                    )}
                    {m.isPrimary && (
                      <span className="absolute left-2 top-2 rounded bg-zinc-900 px-2 py-0.5 text-[10px] font-semibold uppercase text-white dark:bg-zinc-100 dark:text-zinc-900">
                        Primary
                      </span>
                    )}
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveMedia(idx, -1)}
                        className="rounded border border-zinc-200 px-2 py-1 text-xs disabled:opacity-40 dark:border-zinc-800"
                      >
                        &larr;
                      </button>
                      <button
                        type="button"
                        disabled={idx === media.length - 1}
                        onClick={() => moveMedia(idx, 1)}
                        className="rounded border border-zinc-200 px-2 py-1 text-xs disabled:opacity-40 dark:border-zinc-800"
                      >
                        &rarr;
                      </button>
                    </div>

                    <div className="flex gap-1.5">
                      {!m.isPrimary && (
                        <button
                          type="button"
                          onClick={() => setPrimaryMedia(idx)}
                          className="rounded border border-zinc-200 px-2 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800"
                        >
                          Set Primary
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleRemoveMedia(idx)}
                        className="rounded border border-red-200 px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-50 dark:border-red-800/60 dark:text-red-400 dark:hover:bg-red-950/60"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {embedded && (
        <div className="flex items-center justify-end gap-3 border-t border-zinc-200 pt-4 dark:border-zinc-800">
          {onCancel && (
            <button
              type="button"
              disabled={saving}
              onClick={onCancel}
              className="rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              Cancel
            </button>
          )}
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-zinc-900 px-5 py-2 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
          >
            {saving ? "Saving..." : isEditing ? "Save Changes" : "Create Product"}
          </button>
        </div>
      )}
    </form>
  );
}
