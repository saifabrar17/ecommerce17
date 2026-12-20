import { cache } from "react";
import { io } from "next/cache";
import type { FulfillmentMode, Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import type {
  CompareProductData,
  CompareTemplateRow,
  PublicBrandOption,
  PublicCampaignBanner,
  PublicCategoryCard,
  PublicProductCard,
  PublicProductDetail,
  PublicSpecRow,
} from "@/lib/store-types";
import {
  formatPublicAuthorName,
  normalizeAttributes,
} from "@/lib/store-utils";

/**
 * Explicit public product card select — NEVER selects admin costing fields
 * (costRmb, exchangeRate, shippingCostBdt, otherCostBdt, inventoryUnits, purchaseItems).
 */
const PUBLIC_CARD_SELECT = {
  id: true,
  name: true,
  slug: true,
  productCode: true,
  regularPrice: true,
  salePrice: true,
  fulfillmentMode: true,
  preBookEtaText: true,
  isFeatured: true,
  brand: {
    select: { id: true, name: true, slug: true },
  },
  category: {
    select: { id: true, name: true, slug: true },
  },
  media: {
    where: { type: "IMAGE" as const },
    orderBy: [{ isPrimary: "desc" as const }, { sortOrder: "asc" as const }],
    take: 1,
    select: { url: true },
  },
} satisfies Prisma.ProductSelect;

function mapCard(
  row: Prisma.ProductGetPayload<{ select: typeof PUBLIC_CARD_SELECT }>
): PublicProductCard {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    productCode: row.productCode,
    brand: row.brand,
    category: row.category,
    regularPrice: row.regularPrice,
    salePrice: row.salePrice,
    fulfillmentMode: row.fulfillmentMode,
    preBookEtaText: row.preBookEtaText,
    isFeatured: row.isFeatured,
    primaryImageUrl: row.media[0]?.url ?? null,
  };
}

export const getActiveCategories = cache(
  async (): Promise<PublicCategoryCard[]> => {
    const rows = await db.category.findMany({
      where: { isActive: true },
      orderBy: [{ name: "asc" }],
      select: {
        id: true,
        name: true,
        slug: true,
        imageUrl: true,
        _count: {
          select: {
            products: { where: { isPublished: true } },
          },
        },
      },
    });

    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      slug: row.slug,
      imageUrl: row.imageUrl,
      productCount: row._count.products,
    }));
  }
);

export const getAllBrands = cache(async (): Promise<PublicBrandOption[]> => {
  const rows = await db.brand.findMany({
    orderBy: [{ name: "asc" }],
    select: {
      id: true,
      name: true,
      slug: true,
      logoUrl: true,
      _count: {
        select: {
          products: { where: { isPublished: true } },
        },
      },
    },
  });

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    slug: row.slug,
    logoUrl: row.logoUrl,
    productCount: row._count.products,
  }));
});

export async function getActiveCampaignBanners(): Promise<
  PublicCampaignBanner[]
> {
  await io();
  const now = new Date();
  return db.campaignBanner.findMany({
    where: {
      isActive: true,
      AND: [
        { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
        { OR: [{ endsAt: null }, { endsAt: { gte: now } }] },
      ],
    },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
    select: {
      id: true,
      title: true,
      subtitle: true,
      imageUrl: true,
      ctaText: true,
      ctaLink: true,
    },
  });
}

export async function getHomepageData() {
  const [banners, categories, inStockRaw, preBookRaw, publishedRaw] =
    await Promise.all([
      getActiveCampaignBanners(),
      getActiveCategories(),
      db.product.findMany({
        where: { isPublished: true, fulfillmentMode: "IN_STOCK" },
        orderBy: [{ isFeatured: "desc" }, { createdAt: "desc" }],
        take: 8,
        select: PUBLIC_CARD_SELECT,
      }),
      db.product.findMany({
        where: { isPublished: true, fulfillmentMode: "PRE_BOOK" },
        orderBy: [{ isFeatured: "desc" }, { createdAt: "desc" }],
        take: 8,
        select: PUBLIC_CARD_SELECT,
      }),
      db.product.findMany({
        where: { isPublished: true, salePrice: { not: null } },
        orderBy: [{ isFeatured: "desc" }, { updatedAt: "desc" }],
        take: 24,
        select: PUBLIC_CARD_SELECT,
      }),
    ]);

  const discountedProducts = publishedRaw
    .filter(
      (p) => typeof p.salePrice === "number" && p.salePrice > 0 && p.salePrice < p.regularPrice
    )
    .sort(
      (a, b) =>
        (b.regularPrice - (b.salePrice ?? b.regularPrice)) / b.regularPrice -
        (a.regularPrice - (a.salePrice ?? a.regularPrice)) / a.regularPrice
    )
    .slice(0, 8)
    .map(mapCard);

  return {
    banners,
    categories,
    inStockProducts: inStockRaw.map(mapCard),
    preBookProducts: preBookRaw.map(mapCard),
    discountedProducts,
  };
}

export interface CatalogFilterInput {
  q?: string;
  category?: string;
  brand?: string;
  availability?: string;
  minPrice?: string;
  maxPrice?: string;
  sort?: string;
  deals?: string;
}

const VALID_AVAILABILITY = new Set<FulfillmentMode>([
  "IN_STOCK",
  "PRE_BOOK",
  "OUT_OF_STOCK",
]);

function parsePositiveInt(raw: string | undefined): number | null {
  if (!raw) return null;
  const n = Number(raw.trim());
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.floor(n);
}

export async function getCatalogProducts(filters: CatalogFilterInput) {
  const q = filters.q?.trim() ?? "";
  const categorySlug = filters.category?.trim() ?? "";
  const brandSlug = filters.brand?.trim() ?? "";
  const availabilityRaw = filters.availability?.trim().toUpperCase() ?? "";
  const availability = VALID_AVAILABILITY.has(availabilityRaw as FulfillmentMode)
    ? (availabilityRaw as FulfillmentMode)
    : undefined;
  const minPrice = parsePositiveInt(filters.minPrice);
  const maxPrice = parsePositiveInt(filters.maxPrice);
  const dealsOnly = filters.deals === "true" || filters.deals === "1";
  const sort =
    filters.sort === "price_asc" || filters.sort === "price_desc"
      ? filters.sort
      : "newest";

  const where: Prisma.ProductWhereInput = {
    isPublished: true,
    ...(categorySlug ? { category: { slug: categorySlug } } : {}),
    ...(brandSlug ? { brand: { slug: brandSlug } } : {}),
    ...(availability ? { fulfillmentMode: availability } : {}),
    ...(dealsOnly ? { salePrice: { not: null } } : {}),
    ...(q
      ? {
          OR: [
            { name: { contains: q, mode: "insensitive" } },
            { productCode: { contains: q, mode: "insensitive" } },
            { description: { contains: q, mode: "insensitive" } },
            { brand: { name: { contains: q, mode: "insensitive" } } },
            { category: { name: { contains: q, mode: "insensitive" } } },
          ],
        }
      : {}),
  };

  const rows = await db.product.findMany({
    where,
    orderBy: [{ isFeatured: "desc" }, { createdAt: "desc" }],
    select: PUBLIC_CARD_SELECT,
  });

  // Apply effective-price filtering & sorting accurately in JS since Prisma cannot
  // coalesce(salePrice, regularPrice) in a single where/orderBy clause.
  let mapped = rows
    .filter((row) => {
      if (dealsOnly) {
        if (
          typeof row.salePrice !== "number" ||
          row.salePrice <= 0 ||
          row.salePrice >= row.regularPrice
        ) {
          return false;
        }
      }
      const effective =
        typeof row.salePrice === "number" &&
        row.salePrice > 0 &&
        row.salePrice < row.regularPrice
          ? row.salePrice
          : row.regularPrice;

      if (minPrice !== null && effective < minPrice) return false;
      if (maxPrice !== null && effective > maxPrice) return false;
      return true;
    })
    .map(mapCard);

  if (sort === "price_asc" || sort === "price_desc") {
    const dir = sort === "price_asc" ? 1 : -1;
    mapped = mapped.sort((a, b) => {
      const priceA =
        a.salePrice && a.salePrice < a.regularPrice ? a.salePrice : a.regularPrice;
      const priceB =
        b.salePrice && b.salePrice < b.regularPrice ? b.salePrice : b.regularPrice;
      return (priceA - priceB) * dir;
    });
  }

  return mapped;
}

export const getProductBySlug = cache(
  async (slug: string): Promise<PublicProductDetail | null> => {
    const row = await db.product.findFirst({
      where: { slug, isPublished: true },
      select: {
        id: true,
        name: true,
        slug: true,
        productCode: true,
        regularPrice: true,
        salePrice: true,
        keyFeatures: true,
        description: true,
        warrantyInfo: true,
        authenticityNote: true,
        fulfillmentMode: true,
        preBookEtaText: true,
        isFeatured: true,
        brand: {
          select: { id: true, name: true, slug: true, logoUrl: true },
        },
        category: {
          select: { id: true, name: true, slug: true },
        },
        media: {
          orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }],
          select: {
            id: true,
            type: true,
            url: true,
            isPrimary: true,
            sortOrder: true,
          },
        },
        // Explicit public select — NO costing fields!
        variants: {
          orderBy: { createdAt: "asc" },
          select: {
            id: true,
            sku: true,
            label: true,
            attributes: true,
            priceOverride: true,
            stockQty: true,
            preBookLimit: true,
            warrantyMonths: true,
          },
        },
        specValues: {
          select: {
            value: true,
            template: {
              select: {
                id: true,
                group: true,
                keyName: true,
                sortOrder: true,
              },
            },
          },
        },
        reviews: {
          where: { isApproved: true },
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            rating: true,
            comment: true,
            createdAt: true,
            user: { select: { name: true } },
            order: { select: { status: true } },
          },
        },
        questions: {
          where: { isPublished: true },
          orderBy: [{ answeredAt: "desc" }, { createdAt: "desc" }],
          select: {
            id: true,
            question: true,
            answer: true,
            answeredAt: true,
            createdAt: true,
            user: { select: { name: true } },
          },
        },
      },
    });

    if (!row) return null;

    const specs: PublicSpecRow[] = row.specValues
      .map((sv) => ({
        templateId: sv.template.id,
        group: sv.template.group,
        keyName: sv.template.keyName,
        sortOrder: sv.template.sortOrder,
        value: sv.value,
      }))
      .sort(
        (a, b) =>
          a.sortOrder - b.sortOrder ||
          a.group.localeCompare(b.group) ||
          a.keyName.localeCompare(b.keyName)
      );

    const distribution: Record<1 | 2 | 3 | 4 | 5, number> = {
      1: 0,
      2: 0,
      3: 0,
      4: 0,
      5: 0,
    };
    let ratingSum = 0;

    const reviews = row.reviews.map((r) => {
      const clamped = Math.min(5, Math.max(1, Math.round(r.rating))) as
        | 1
        | 2
        | 3
        | 4
        | 5;
      distribution[clamped] += 1;
      ratingSum += clamped;
      return {
        id: r.id,
        rating: clamped,
        comment: r.comment,
        createdAt: r.createdAt.toISOString(),
        authorName: formatPublicAuthorName(r.user.name),
        verifiedPurchase: r.order.status === "DELIVERED",
      };
    });

    const questions = row.questions.map((q) => ({
      id: q.id,
      question: q.question,
      answer: q.answer,
      answeredAt: q.answeredAt ? q.answeredAt.toISOString() : null,
      createdAt: q.createdAt.toISOString(),
      authorName: formatPublicAuthorName(q.user.name),
    }));

    return {
      id: row.id,
      name: row.name,
      slug: row.slug,
      productCode: row.productCode,
      brand: row.brand,
      category: row.category,
      regularPrice: row.regularPrice,
      salePrice: row.salePrice,
      keyFeatures: row.keyFeatures,
      description: row.description,
      warrantyInfo: row.warrantyInfo,
      authenticityNote: row.authenticityNote,
      fulfillmentMode: row.fulfillmentMode,
      preBookEtaText: row.preBookEtaText,
      isFeatured: row.isFeatured,
      media: row.media,
      variants: row.variants.map((v) => ({
        id: v.id,
        sku: v.sku,
        label: v.label,
        attributes: normalizeAttributes(v.attributes),
        priceOverride: v.priceOverride,
        stockQty: v.stockQty,
        preBookLimit: v.preBookLimit,
        warrantyMonths: v.warrantyMonths,
      })),
      specs,
      reviews,
      questions,
      reviewSummary: {
        count: reviews.length,
        average:
          reviews.length > 0
            ? Number((ratingSum / reviews.length).toFixed(1))
            : 0,
        distribution,
      },
    };
  }
);

export async function getRelatedProducts(
  productId: string,
  categoryId: string,
  brandId: string,
  limit = 4
): Promise<PublicProductCard[]> {
  const sameCategory = await db.product.findMany({
    where: {
      isPublished: true,
      categoryId,
      id: { not: productId },
    },
    orderBy: [{ isFeatured: "desc" }, { createdAt: "desc" }],
    take: limit,
    select: PUBLIC_CARD_SELECT,
  });

  if (sameCategory.length >= limit) {
    return sameCategory.map(mapCard);
  }

  const excludeIds = [productId, ...sameCategory.map((p) => p.id)];
  const complementary = await db.product.findMany({
    where: {
      isPublished: true,
      id: { notIn: excludeIds },
    },
    orderBy: [{ isFeatured: "desc" }, { createdAt: "desc" }],
    take: limit - sameCategory.length,
    select: PUBLIC_CARD_SELECT,
  });

  // Prioritize same-brand complementary items first
  complementary.sort((a, b) => {
    const aSameBrand = a.brand.id === brandId ? 1 : 0;
    const bSameBrand = b.brand.id === brandId ? 1 : 0;
    return bSameBrand - aSameBrand;
  });

  return [...sameCategory, ...complementary].map(mapCard);
}

export async function getCompareProductsData(rawIds: string[]): Promise<{
  products: CompareProductData[];
  templates: CompareTemplateRow[];
  categoryMismatch: boolean;
  primaryCategory: { id: string; name: string; slug: string } | null;
}> {
  const uniqueIds = Array.from(
    new Set(rawIds.map((id) => id.trim()).filter(Boolean))
  ).slice(0, 4);

  if (uniqueIds.length === 0) {
    return {
      products: [],
      templates: [],
      categoryMismatch: false,
      primaryCategory: null,
    };
  }

  const rows = await db.product.findMany({
    where: {
      isPublished: true,
      OR: [{ id: { in: uniqueIds } }, { slug: { in: uniqueIds } }],
    },
    select: {
      id: true,
      slug: true,
      name: true,
      productCode: true,
      regularPrice: true,
      salePrice: true,
      fulfillmentMode: true,
      preBookEtaText: true,
      warrantyInfo: true,
      keyFeatures: true,
      brand: {
        select: { id: true, name: true, slug: true },
      },
      category: {
        select: { id: true, name: true, slug: true },
      },
      media: {
        where: { type: "IMAGE" },
        orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }],
        take: 1,
        select: { url: true },
      },
      variants: {
        select: {
          stockQty: true,
          warrantyMonths: true,
        },
      },
      specValues: {
        select: {
          templateId: true,
          value: true,
        },
      },
    },
  });

  // Preserve requested URL order
  const rowByKey = new Map<string, (typeof rows)[number]>();
  for (const row of rows) {
    rowByKey.set(row.id, row);
    rowByKey.set(row.slug, row);
  }
  const ordered: typeof rows = [];
  const seen = new Set<string>();
  for (const key of uniqueIds) {
    const match = rowByKey.get(key);
    if (match && !seen.has(match.id)) {
      seen.add(match.id);
      ordered.push(match);
    }
  }

  if (ordered.length === 0) {
    return {
      products: [],
      templates: [],
      categoryMismatch: false,
      primaryCategory: null,
    };
  }

  const primaryCategory = ordered[0].category;
  const sameCategoryRows = ordered.filter(
    (p) => p.category.id === primaryCategory.id
  );
  const categoryMismatch = sameCategoryRows.length < ordered.length;

  const templates = await db.categorySpecTemplate.findMany({
    where: { categoryId: primaryCategory.id },
    orderBy: [{ sortOrder: "asc" }, { group: "asc" }, { keyName: "asc" }],
    select: {
      id: true,
      group: true,
      keyName: true,
      sortOrder: true,
    },
  });

  const products: CompareProductData[] = sameCategoryRows.map((p) => ({
    id: p.id,
    slug: p.slug,
    name: p.name,
    productCode: p.productCode,
    brand: p.brand,
    category: p.category,
    regularPrice: p.regularPrice,
    salePrice: p.salePrice,
    fulfillmentMode: p.fulfillmentMode,
    preBookEtaText: p.preBookEtaText,
    warrantyInfo: p.warrantyInfo,
    keyFeatures: p.keyFeatures,
    primaryImageUrl: p.media[0]?.url ?? null,
    totalStockQty: p.variants.reduce((acc, v) => acc + v.stockQty, 0),
    warrantyMonths: p.variants.reduce(
      (max, v) => Math.max(max, v.warrantyMonths),
      0
    ),
    specMap: Object.fromEntries(p.specValues.map((sv) => [sv.templateId, sv.value])),
  }));

  return {
    products,
    templates,
    categoryMismatch,
    primaryCategory,
  };
}
