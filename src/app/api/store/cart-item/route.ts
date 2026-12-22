import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getEffectivePrice } from "@/lib/store-utils";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const productId = searchParams.get("productId")?.trim();

  if (!productId) {
    return NextResponse.json({ error: "productId is required" }, { status: 400 });
  }

  const product = await db.product.findFirst({
    where: { id: productId, isPublished: true },
    select: {
      id: true,
      slug: true,
      name: true,
      regularPrice: true,
      salePrice: true,
      fulfillmentMode: true,
      preBookEtaText: true,
      brand: { select: { name: true } },
      category: { select: { slug: true } },
      media: {
        where: { type: "IMAGE" },
        orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }],
        take: 1,
        select: { url: true },
      },
      variants: {
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          sku: true,
          label: true,
          priceOverride: true,
          stockQty: true,
        },
      },
    },
  });

  if (!product) {
    return NextResponse.json({ error: "Product not found" }, { status: 404 });
  }

  if (product.fulfillmentMode === "OUT_OF_STOCK") {
    return NextResponse.json(
      { error: "This product is currently out of stock." },
      { status: 400 }
    );
  }

  const preferredVariant =
    product.fulfillmentMode === "IN_STOCK"
      ? product.variants.find((v) => v.stockQty > 0) ?? product.variants[0]
      : product.variants[0];

  if (!preferredVariant) {
    return NextResponse.json(
      { error: "No variant available for this product." },
      { status: 400 }
    );
  }

  if (product.fulfillmentMode === "IN_STOCK" && preferredVariant.stockQty <= 0) {
    return NextResponse.json(
      { error: "This item is currently out of stock." },
      { status: 400 }
    );
  }

  return NextResponse.json({
    item: {
      productId: product.id,
      variantId: preferredVariant.id,
      slug: product.slug,
      name: product.name,
      brandName: product.brand.name,
      categorySlug: product.category.slug,
      variantLabel: preferredVariant.label,
      sku: preferredVariant.sku,
      unitPriceBdt: getEffectivePrice(
        product.regularPrice,
        product.salePrice,
        preferredVariant.priceOverride
      ),
      imageUrl: product.media[0]?.url ?? null,
      itemFulfillmentMode:
        product.fulfillmentMode === "PRE_BOOK" ? "PRE_BOOK" : "IN_STOCK",
      preBookEtaText: product.preBookEtaText,
      maxStockQty:
        product.fulfillmentMode === "IN_STOCK" ? preferredVariant.stockQty : null,
    },
  });
}
