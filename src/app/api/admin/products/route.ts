import { NextResponse } from "next/server";
import { z } from "zod";
import { FulfillmentMode, Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { ensureAdminApi, handleApiError } from "@/lib/admin-api";
import { slugify } from "@/lib/admin-utils";

const variantInputSchema = z.object({
  id: z.string().optional(),
  sku: z.string().trim().min(1, "Variant SKU is required").max(80),
  label: z.string().trim().min(1, "Variant label is required").max(120),
  attributes: z.record(z.string(), z.string()).optional().nullable(),
  priceOverride: z.coerce.number().int().positive().optional().nullable(),
  stockQty: z.coerce.number().int().min(0).default(0),
  preBookLimit: z.coerce.number().int().min(0).optional().nullable(),
  requiresSerial: z.boolean().default(false),
  warrantyMonths: z.coerce.number().int().min(0).max(120).default(0),
  costRmb: z.coerce.number().min(0).optional().nullable(),
  exchangeRate: z.coerce.number().min(0).optional().nullable(),
  shippingCostBdt: z.coerce.number().int().min(0).default(0),
  otherCostBdt: z.coerce.number().int().min(0).default(0),
});

const specValueInputSchema = z.object({
  templateId: z.string().trim().min(1),
  value: z.string().trim(),
});

const mediaInputSchema = z.object({
  id: z.string().optional(),
  type: z.enum(["IMAGE", "VIDEO"]).default("IMAGE"),
  url: z.string().trim().url("Valid media URL is required"),
  provider: z.enum(["CLOUDINARY", "R2", "S3"]).default("CLOUDINARY"),
  publicId: z.string().trim().optional().nullable(),
  isPrimary: z.boolean().default(false),
  sortOrder: z.coerce.number().int().min(0).default(0),
});

export const productPayloadSchema = z.object({
  name: z.string().trim().min(1, "Product name is required").max(160),
  slug: z.string().trim().max(180).optional(),
  productCode: z.string().trim().min(1, "Product code (SKU) is required").max(80),
  brandId: z.string().trim().min(1, "Brand is required"),
  categoryId: z.string().trim().min(1, "Category is required"),
  regularPrice: z.coerce.number().int().min(1, "Regular price must be > 0"),
  salePrice: z.coerce.number().int().positive().optional().nullable(),
  keyFeatures: z.array(z.string().trim().min(1)).default([]),
  description: z.string().trim().min(1, "Description is required"),
  warrantyInfo: z.string().trim().optional().nullable(),
  authenticityNote: z.string().trim().optional().nullable(),
  fulfillmentMode: z.nativeEnum(FulfillmentMode).default("IN_STOCK"),
  preBookEtaText: z.string().trim().optional().nullable(),
  isPublished: z.boolean().default(true),
  isFeatured: z.boolean().default(false),
  variants: z.array(variantInputSchema).min(1, "At least one variant is required"),
  specValues: z.array(specValueInputSchema).default([]),
  media: z.array(mediaInputSchema).default([]),
});

export async function GET(request: Request) {
  const { errorResponse } = await ensureAdminApi();
  if (errorResponse) return errorResponse;

  try {
    const { searchParams } = new URL(request.url);
    const q = searchParams.get("q")?.trim() ?? "";
    const categoryId = searchParams.get("categoryId")?.trim() ?? "";
    const brandId = searchParams.get("brandId")?.trim() ?? "";
    const fulfillmentMode = searchParams.get("fulfillmentMode")?.trim() ?? "";
    const published = searchParams.get("published")?.trim() ?? "";

    const where: Prisma.ProductWhereInput = {
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: "insensitive" } },
              { productCode: { contains: q, mode: "insensitive" } },
              { slug: { contains: q, mode: "insensitive" } },
              {
                variants: {
                  some: { sku: { contains: q, mode: "insensitive" } },
                },
              },
            ],
          }
        : {}),
      ...(categoryId ? { categoryId } : {}),
      ...(brandId ? { brandId } : {}),
      ...(fulfillmentMode &&
      Object.values(FulfillmentMode).includes(fulfillmentMode as FulfillmentMode)
        ? { fulfillmentMode: fulfillmentMode as FulfillmentMode }
        : {}),
      ...(published === "true"
        ? { isPublished: true }
        : published === "false"
          ? { isPublished: false }
          : {}),
    };

    const products = await db.product.findMany({
      where,
      orderBy: { updatedAt: "desc" },
      include: {
        brand: { select: { id: true, name: true } },
        category: { select: { id: true, name: true } },
        variants: {
          select: {
            id: true,
            sku: true,
            label: true,
            stockQty: true,
            priceOverride: true,
            requiresSerial: true,
          },
        },
        media: {
          orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }],
          take: 1,
        },
      },
    });

    return NextResponse.json({ products });
  } catch (error) {
    return handleApiError(error, "Failed to load products.");
  }
}

export async function POST(request: Request) {
  const { errorResponse } = await ensureAdminApi();
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const parsed = productPayloadSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid product data" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const slug = slugify(data.slug || data.name);
    if (!slug) {
      return NextResponse.json({ error: "Valid slug is required." }, { status: 400 });
    }

    if (data.salePrice != null && data.salePrice > data.regularPrice) {
      return NextResponse.json(
        { error: "Sale price cannot exceed regular price." },
        { status: 400 }
      );
    }

    const normalizedMedia = data.media.map((m, idx) => ({
      type: m.type,
      url: m.url,
      provider: m.provider,
      publicId: m.publicId || null,
      isPrimary: m.isPrimary,
      sortOrder: idx,
    }));

    if (normalizedMedia.length > 0 && !normalizedMedia.some((m) => m.isPrimary)) {
      normalizedMedia[0].isPrimary = true;
    }

    const nonEmptySpecs = data.specValues.filter((s) => s.value.length > 0);

    const product = await db.product.create({
      data: {
        name: data.name,
        slug,
        productCode: data.productCode,
        brandId: data.brandId,
        categoryId: data.categoryId,
        regularPrice: data.regularPrice,
        salePrice: data.salePrice ?? null,
        keyFeatures: data.keyFeatures,
        description: data.description,
        warrantyInfo: data.warrantyInfo || null,
        authenticityNote: data.authenticityNote || null,
        fulfillmentMode: data.fulfillmentMode,
        preBookEtaText: data.preBookEtaText || null,
        isPublished: data.isPublished,
        isFeatured: data.isFeatured,
        variants: {
          create: data.variants.map((v) => ({
            sku: v.sku,
            label: v.label,
            attributes: v.attributes ?? Prisma.JsonNull,
            priceOverride: v.priceOverride ?? null,
            stockQty: v.stockQty,
            preBookLimit: v.preBookLimit ?? null,
            requiresSerial: v.requiresSerial,
            warrantyMonths: v.warrantyMonths,
            costRmb: v.costRmb ?? null,
            exchangeRate: v.exchangeRate ?? null,
            shippingCostBdt: v.shippingCostBdt,
            otherCostBdt: v.otherCostBdt,
          })),
        },
        specValues: {
          create: nonEmptySpecs.map((s) => ({
            templateId: s.templateId,
            value: s.value,
          })),
        },
        media: {
          create: normalizedMedia,
        },
      },
      include: {
        variants: true,
        specValues: true,
        media: true,
      },
    });

    return NextResponse.json({ product }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to create product.");
  }
}
