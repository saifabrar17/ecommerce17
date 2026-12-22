import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth";
import {
  computeVariantLandedCostBdt,
  generateOrderNumber,
  isValidBdPhone,
  normalizeBdPhone,
} from "@/lib/order-utils";
import { getEffectivePrice } from "@/lib/store-utils";
import {
  getClientIp,
  isTurnstileEnabled,
  verifyTurnstileToken,
} from "@/lib/turnstile";
import type { ItemFulfillmentMode, OrderType } from "@prisma/client";

const checkoutSchema = z
  .object({
    customerName: z.string().trim().min(2, "Full name is required").max(120),
    customerPhone: z
      .string()
      .trim()
      .refine((val) => isValidBdPhone(val), {
        message: "Enter a valid Bangladesh phone number (01XXXXXXXXX).",
      }),
    division: z.string().trim().min(2, "Division is required").max(80),
    district: z.string().trim().min(2, "District is required").max(80),
    address: z.string().trim().min(5, "Full delivery address is required").max(400),
    note: z.string().trim().max(500).optional(),
    turnstileToken: z.string().trim().optional(),
    items: z
      .array(
        z.object({
          productId: z.string().trim().min(1),
          variantId: z.string().trim().min(1),
          quantity: z.number().int().min(1).max(50),
        })
      )
      .min(1, "Your cart is empty."),
  })
  .superRefine((data, ctx) => {
    if (isTurnstileEnabled() && !data.turnstileToken) {
      ctx.addIssue({
        code: "custom",
        path: ["turnstileToken"],
        message: "Please complete the verification check.",
      });
    }
  });

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = checkoutSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid checkout data." },
        { status: 400 }
      );
    }

    const verification = await verifyTurnstileToken(
      parsed.data.turnstileToken,
      getClientIp(request.headers)
    );
    if (!verification.success) {
      return NextResponse.json(
        { error: verification.error ?? "Verification failed. Please try again." },
        { status: 403 }
      );
    }

    const session = await auth();
    const normalizedPhone = normalizeBdPhone(parsed.data.customerPhone);

    // Deduplicate identical variant lines if client sent duplicates
    const qtyByVariant = new Map<string, { productId: string; quantity: number }>();
    for (const line of parsed.data.items) {
      const existing = qtyByVariant.get(line.variantId);
      if (existing) {
        existing.quantity += line.quantity;
      } else {
        qtyByVariant.set(line.variantId, {
          productId: line.productId,
          quantity: line.quantity,
        });
      }
    }

    const variantIds = Array.from(qtyByVariant.keys());
    const variants = await db.productVariant.findMany({
      where: { id: { in: variantIds } },
      include: {
        product: {
          select: {
            id: true,
            name: true,
            regularPrice: true,
            salePrice: true,
            fulfillmentMode: true,
            isPublished: true,
          },
        },
      },
    });

    if (variants.length !== variantIds.length) {
      return NextResponse.json(
        { error: "One or more items in your cart are no longer available." },
        { status: 400 }
      );
    }

    const variantById = new Map(variants.map((v) => [v.id, v]));

    let subtotal = 0;
    let hasInStock = false;
    let hasPreBook = false;

    const orderItemsData: Array<{
      productId: string;
      variantId: string;
      quantity: number;
      productTitle: string;
      variantLabel: string;
      sku: string;
      unitPriceBdt: number;
      unitLandedCostBdt: number;
      itemFulfillmentMode: ItemFulfillmentMode;
    }> = [];

    for (const [variantId, reqItem] of qtyByVariant.entries()) {
      const variant = variantById.get(variantId);
      if (!variant || !variant.product.isPublished) {
        return NextResponse.json(
          { error: "An item in your cart is unavailable." },
          { status: 400 }
        );
      }
      if (variant.productId !== reqItem.productId) {
        return NextResponse.json(
          { error: "Invalid product variant combination." },
          { status: 400 }
        );
      }
      if (reqItem.quantity > 50) {
        return NextResponse.json(
          { error: `Maximum quantity per item is 50 (${variant.product.name}).` },
          { status: 400 }
        );
      }
      if (variant.product.fulfillmentMode === "OUT_OF_STOCK") {
        return NextResponse.json(
          { error: `${variant.product.name} is currently out of stock.` },
          { status: 400 }
        );
      }

      const mode: ItemFulfillmentMode =
        variant.product.fulfillmentMode === "PRE_BOOK" ? "PRE_BOOK" : "IN_STOCK";
      if (mode === "IN_STOCK") hasInStock = true;
      if (mode === "PRE_BOOK") hasPreBook = true;

      const unitPriceBdt = getEffectivePrice(
        variant.product.regularPrice,
        variant.product.salePrice,
        variant.priceOverride
      );
      const unitLandedCostBdt = computeVariantLandedCostBdt(variant);

      subtotal += unitPriceBdt * reqItem.quantity;

      orderItemsData.push({
        productId: variant.product.id,
        variantId: variant.id,
        quantity: reqItem.quantity,
        productTitle: variant.product.name,
        variantLabel: variant.label,
        sku: variant.sku,
        unitPriceBdt,
        unitLandedCostBdt,
        itemFulfillmentMode: mode,
      });
    }

    const orderType: OrderType =
      hasInStock && hasPreBook
        ? "MIXED"
        : hasPreBook
          ? "PRE_BOOK"
          : "IN_STOCK";

    // Generate unique order number with collision retry
    let orderNumber = generateOrderNumber();
    for (let attempt = 0; attempt < 5; attempt++) {
      const exists = await db.order.findUnique({
        where: { orderNumber },
        select: { id: true },
      });
      if (!exists) break;
      orderNumber = generateOrderNumber();
    }

    // Do NOT deduct stockQty on guest checkout — only when Admin confirms the order.
    const created = await db.order.create({
      data: {
        orderNumber,
        userId: session?.user?.id ?? null,
        source: "WEBSITE",
        customerName: parsed.data.customerName,
        customerPhone: normalizedPhone,
        division: parsed.data.division,
        district: parsed.data.district,
        address: parsed.data.address,
        note: parsed.data.note || null,
        orderType,
        subtotal,
        deliveryFee: 0,
        discountTotal: 0,
        grandTotal: subtotal,
        paidAmount: 0,
        paymentMethod: "COD_MANUAL",
        paymentStatus: "UNPAID",
        status: "PENDING_CONFIRMATION",
        items: {
          create: orderItemsData,
        },
      },
      select: {
        id: true,
        orderNumber: true,
        customerPhone: true,
        orderType: true,
        status: true,
        subtotal: true,
        grandTotal: true,
        createdAt: true,
      },
    });

    return NextResponse.json({ order: created }, { status: 201 });
  } catch (error) {
    console.error("Guest checkout error:", error);
    return NextResponse.json(
      { error: "Unable to place order right now. Please try again." },
      { status: 500 }
    );
  }
}
