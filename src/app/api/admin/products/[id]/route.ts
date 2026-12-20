import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { ensureAdminApi, handleApiError } from "@/lib/admin-api";
import { slugify } from "@/lib/admin-utils";
import { productPayloadSchema } from "../route";
import { mediaProvider } from "@/lib/media";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { errorResponse } = await ensureAdminApi();
  if (errorResponse) return errorResponse;

  try {
    const { id } = await context.params;
    const product = await db.product.findUnique({
      where: { id },
      include: {
        brand: true,
        category: {
          include: {
            specTemplates: {
              orderBy: [{ sortOrder: "asc" }, { group: "asc" }, { keyName: "asc" }],
            },
          },
        },
        variants: {
          orderBy: { createdAt: "asc" },
          include: {
            _count: {
              select: { inventoryUnits: true, orderItems: true, purchaseItems: true },
            },
          },
        },
        specValues: true,
        media: {
          orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
        },
      },
    });

    if (!product) {
      return NextResponse.json({ error: "Product not found." }, { status: 404 });
    }

    return NextResponse.json({ product });
  } catch (error) {
    return handleApiError(error, "Failed to load product.");
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { errorResponse } = await ensureAdminApi();
  if (errorResponse) return errorResponse;

  try {
    const { id } = await context.params;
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

    const existing = await db.product.findUnique({
      where: { id },
      include: {
        variants: {
          include: {
            _count: { select: { orderItems: true, purchaseItems: true } },
          },
        },
      },
    });

    if (!existing) {
      return NextResponse.json({ error: "Product not found." }, { status: 404 });
    }

    const incomingVariantIds = new Set(
      data.variants.map((v) => v.id).filter((vid): vid is string => Boolean(vid))
    );
    const variantsToDelete = existing.variants.filter(
      (v) => !incomingVariantIds.has(v.id)
    );

    const blockedVariant = variantsToDelete.find(
      (v) => v._count.orderItems > 0 || v._count.purchaseItems > 0
    );
    if (blockedVariant) {
      return NextResponse.json(
        {
          error: `Cannot remove variant "${blockedVariant.label}" (${blockedVariant.sku}) because it is linked to orders or purchases.`,
        },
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

    const updated = await db.$transaction(async (tx) => {
      if (variantsToDelete.length > 0) {
        await tx.productVariant.deleteMany({
          where: { id: { in: variantsToDelete.map((v) => v.id) } },
        });
      }

      for (const v of data.variants) {
        const variantData = {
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
        };

        if (v.id && existing.variants.some((ev) => ev.id === v.id)) {
          await tx.productVariant.update({
            where: { id: v.id },
            data: variantData,
          });
        } else {
          await tx.productVariant.create({
            data: {
              ...variantData,
              productId: id,
            },
          });
        }
      }

      await tx.productSpecValue.deleteMany({ where: { productId: id } });
      if (nonEmptySpecs.length > 0) {
        await tx.productSpecValue.createMany({
          data: nonEmptySpecs.map((s) => ({
            productId: id,
            templateId: s.templateId,
            value: s.value,
          })),
        });
      }

      await tx.productMedia.deleteMany({ where: { productId: id } });
      if (normalizedMedia.length > 0) {
        await tx.productMedia.createMany({
          data: normalizedMedia.map((m) => ({
            ...m,
            productId: id,
          })),
        });
      }

      return tx.product.update({
        where: { id },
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
        },
        include: {
          variants: true,
          specValues: true,
          media: { orderBy: { sortOrder: "asc" } },
        },
      });
    });

    return NextResponse.json({ product: updated });
  } catch (error) {
    return handleApiError(error, "Failed to update product.");
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { errorResponse } = await ensureAdminApi();
  if (errorResponse) return errorResponse;

  try {
    const { id } = await context.params;
    const product = await db.product.findUnique({
      where: { id },
      include: {
        media: true,
        _count: { select: { orderItems: true } },
      },
    });

    if (!product) {
      return NextResponse.json({ error: "Product not found." }, { status: 404 });
    }

    if (product._count.orderItems > 0) {
      return NextResponse.json(
        { error: "Cannot delete a product that has existing orders." },
        { status: 400 }
      );
    }

    // Best-effort Cloudinary cleanup
    for (const m of product.media) {
      if (m.provider === "CLOUDINARY" && m.publicId) {
        try {
          await mediaProvider.delete(m.publicId, m.type);
        } catch (err) {
          console.warn("Cloudinary delete warning:", err);
        }
      }
    }

    await db.product.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    return handleApiError(error, "Failed to delete product.");
  }
}
