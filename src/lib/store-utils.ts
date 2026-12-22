import type { FulfillmentMode } from "@prisma/client";

/**
 * Pure pricing & formatting helpers safe to import in both Server and Client components.
 */

export function getEffectivePrice(
  regularPrice: number,
  salePrice: number | null | undefined,
  variantPriceOverride?: number | null
): number {
  if (typeof variantPriceOverride === "number" && variantPriceOverride > 0) {
    return variantPriceOverride;
  }
  if (typeof salePrice === "number" && salePrice > 0 && salePrice < regularPrice) {
    return salePrice;
  }
  return regularPrice;
}

export function getCompareAtPrice(
  regularPrice: number,
  effectivePrice: number
): number | null {
  if (regularPrice > effectivePrice) {
    return regularPrice;
  }
  return null;
}

export function getDiscountPercent(
  regularPrice: number,
  effectivePrice: number
): number | null {
  if (regularPrice <= 0 || effectivePrice >= regularPrice) {
    return null;
  }
  const pct = Math.round(((regularPrice - effectivePrice) / regularPrice) * 100);
  return pct > 0 ? pct : null;
}

export function formatBdtPrice(amount: number): string {
  return `৳${Math.round(amount).toLocaleString("en-US")}`;
}

export function getFulfillmentLabel(mode: FulfillmentMode): string {
  switch (mode) {
    case "IN_STOCK":
      return "In Stock";
    case "PRE_BOOK":
      return "Pre-Book";
    case "OUT_OF_STOCK":
      return "Out of Stock";
  }
}

export function normalizeAttributes(
  raw: unknown
): Record<string, string> | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return null;
  }
  const entries = Object.entries(raw as Record<string, unknown>).filter(
    ([, v]) => typeof v === "string" || typeof v === "number"
  );
  if (entries.length === 0) return null;
  return Object.fromEntries(entries.map(([k, v]) => [k, String(v)]));
}

/**
 * Masks full author names slightly for public Q&A/Review display privacy,
 * or returns "Buynify Customer" when empty.
 */
export function formatPublicAuthorName(name: string | null | undefined): string {
  const trimmed = name?.trim();
  if (!trimmed) return "Buynify Customer";
  const parts = trimmed.split(/\s+/);
  if (parts.length === 1) return parts[0];
  return `${parts[0]} ${parts[parts.length - 1][0]}.`;
}

export function safeExternalHref(url: string | null | undefined): string {
  if (!url) return "/products";
  const trimmed = url.trim();
  if (trimmed.startsWith("/")) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
  } catch {
    // Fallback below
  }
  return "/products";
}

/**
 * Injects Cloudinary automatic format/quality optimization (f_auto,q_auto)
 * into res.cloudinary.com image URLs without double-transforming existing transforms.
 */
export function optimizeCloudinaryUrl(url: string): string {
  try {
    const parsed = new URL(url);
    if (parsed.hostname !== "res.cloudinary.com") return url;
    if (!parsed.pathname.includes("/image/upload/")) return url;
    if (parsed.pathname.includes("/f_auto") || parsed.pathname.includes("/q_auto")) {
      return url;
    }
    parsed.pathname = parsed.pathname.replace(
      "/image/upload/",
      "/image/upload/f_auto,q_auto/"
    );
    return parsed.toString();
  } catch {
    return url;
  }
}

export function isCloudinaryUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  try {
    return new URL(url).hostname === "res.cloudinary.com";
  } catch {
    return false;
  }
}
