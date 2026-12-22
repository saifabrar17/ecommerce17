import { NextResponse } from "next/server";
import { z } from "zod";
import type { ItemFulfillmentMode, OrderSource, OrderStatus, OrderType, Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { ensureAdminApi, handleApiError } from "@/lib/admin-api";
import {
  computeVariantLandedCostBdt,
  generateOrderNumber,
  isValidBdPhone,
  normalizeBdPhone,
} from "@/lib/order-utils";
import { getEffectivePrice } from "@/lib/store-utils";

const offlineOrderSchema = z.object({
  source: z.enum(["FACEBOOK", "WHATSAPP", "WALK_IN", "WEBSITE"]).default("FACEBOOK"),
  customerName: z.string().trim().min(2, "Customer name is required").max(120),
  customerPhone: z
    .string()
    .trim()
    .refine((val) => isValidBdPhone(val), {
      message: "Enter a valid Bangladesh phone number (01XXXXXXXXX).",
    }),
  division: z.string().trim().min(2).max(80).default("Dhaka"),
  district: z.string().trim().min(2).max(80).default("Dhaka"),
  address: z.string().trim().min(3, "Address is required").max(400),
  note: z.string().trim().max(500).optional(),
  adminNote: z.string().trim().max(500).optional(),
  deliveryFee: z.number().int().min(0).default(0),
  discountTotal: z.number().int().min(0).default(0),
  paidAmount: z.number().int().min(0).default(0),
  paymentStatus: z.enum(["UNPAID", "PARTIAL_PAID", "PAID", "REFUNDED"]).default("UNPAID"),
  confirmImmediately: z.boolean().default(false),
  items: z
    .array(
      z.object({
        variantId: z.string().trim().min(1),
        quantity: z.number().int().min(1).max(100),
        unitPriceOverride: z.number().int().min(0).optional(),
        itemFulfillmentMode: z.enum(["IN_STOCK", "PRE_BOOK"]).optional(),
      })
    )
    .min(1, "Add at least one item."),
});

export async function GET(request: Request) {
  const { errorResponse } = await ensureAdminApi();
  if (errorResponse) return errorResponse;

  try {
    const { searchParams } = new URL(request.url);
    const tab = searchParams.get("tab") ?? "pending";
    const source = searchParams.get("source")?.toUpperCase() ?? "";
    const q = searchParams.get("q")?.trim() ?? "";

    const where: Prisma.OrderWhereInput = {};

    if (source && ["WEBSITE", "FACEBOOK", "WHATSAPP", "WALK_IN"].includes(source)) {
      where.source = source as OrderSource;
    }

    switch (tab) {
      case "pending":
        where.status = "PENDING_CONFIRMATION";
        break;
      case "in_stock_active":
        where.orderType = { in: ["IN_STOCK", "MIXED"] };
        where.status = { in: ["CONFIRMED", "PACKED", "SHIPPED"] };
        break;
      case "pre_book":
        where.orderType = { in: ["PRE_BOOK", "MIXED"] };
        where.status = {
          in: [
            "CONFIRMED",
            "SOURCING_CHINA",
            "IN_TRANSIT",
            "ARRIVED_BD",
            "PACKED",
            "SHIPPED",
          ],
        };
        break;
      case "delivered":
        where.status = "DELIVERED";
        break;
      case "returned":
        where.status = "RETURNED";
        break;
      case "cancelled":
        where.status = "CANCELLED";
        break;
      case "all":
      default:
        break;
    }

    if (q) {
      where.OR = [
        { orderNumber: { contains: q, mode: "insensitive" } },
        { customerPhone: { contains: q, mode: "insensitive" } },
        { customerName: { contains: q, mode: "insensitive" } },
      ];
    }

    const orders = await db.order.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: {
        items: {
          select: {
            id: true,
            quantity: true,
            productTitle: true,
            variantLabel: true,
            sku: true,
            unitPriceBdt: true,
            itemFulfillmentMode: true,
            variant: { select: { requiresSerial: true } },
            inventoryUnits: { select: { id: true, imeiOrSerial: true } },
          },
        },
      },
    });

    return NextResponse.json({ orders });
  } catch (error) {
    return handleApiError(error, "Failed to load orders.");
  }
}

export async function POST(request: Request) {
  const { errorResponse } = await ensureAdminApi();
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const parsed = offlineOrderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid order data." },
        { status: 400 }
      );
    }

    const normalizedPhone = normalizeBdPhone(parsed.data.customerPhone);
    const variantIds = Array.from(new Set(parsed.data.items.map((i) => i.variantId)));

    const created = await db.$transaction(async (tx) => {
      const variants = await tx.productVariant.findMany({
        where: { id: { in: variantIds } },
        include: {
          product: {
            select: {
              id: true,
              name: true,
              regularPrice: true,
              salePrice: true,
              fulfillmentMode: true,
            },
          },
        },
      });

      if (variants.length !== variantIds.length) {
        throw new Error("VARIANT_NOT_FOUND");
      }

      const variantById = new Map(variants.map((v) => [v.id, v]));
      let subtotal = 0;
      let hasInStock = false;
      let hasPreBook = false;

      const itemsData: Array<{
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

      for (const line of parsed.data.items) {
        const variant = variantById.get(line.variantId)!;
        const mode: ItemFulfillmentMode =
          line.itemFulfillmentMode ??
          (variant.product.fulfillmentMode === "PRE_BOOK" ? "PRE_BOOK" : "IN_STOCK");

        if (mode === "IN_STOCK") hasInStock = true;
        if (mode === "PRE_BOOK") hasPreBook = true;

        const defaultPrice = getEffectivePrice(
          variant.product.regularPrice,
          variant.product.salePrice,
          variant.priceOverride
        );
        const unitPriceBdt = line.unitPriceOverride ?? defaultPrice;
        const unitLandedCostBdt = computeVariantLandedCostBdt(variant);

        if (parsed.data.confirmImmediately && mode === "IN_STOCK") {
          const updated = await tx.productVariant.updateMany({
            where: {
              id: variant.id,
              stockQty: { gte: line.quantity },
            },
            data: {
              stockQty: { decrement: line.quantity },
            },
          });
          if (updated.count === 0) {
            throw new Error(`INSUFFICIENT_STOCK:${variant.product.name} (${variant.label})`);
          }
        }

        subtotal += unitPriceBdt * line.quantity;
        itemsData.push({
          productId: variant.product.id,
          variantId: variant.id,
          quantity: line.quantity,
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

      const grandTotal = Math.max(
        0,
        subtotal + parsed.data.deliveryFee - parsed.data.discountTotal
      );

      let orderNumber = generateOrderNumber();
      for (let attempt = 0; attempt < 5; attempt++) {
        const exists = await tx.order.findUnique({
          where: { orderNumber },
          select: { id: true },
        });
        if (!exists) break;
        orderNumber = generateOrderNumber();
      }

      const status: OrderStatus = parsed.data.confirmImmediately
        ? "CONFIRMED"
        : "PENDING_CONFIRMATION";

      return tx.order.create({
        data: {
          orderNumber,
          source: parsed.data.source,
          customerName: parsed.data.customerName,
          customerPhone: normalizedPhone,
          division: parsed.data.division,
          district: parsed.data.district,
          address: parsed.data.address,
          note: parsed.data.note || null,
          adminNote: parsed.data.adminNote || null,
          orderType,
          subtotal,
          deliveryFee: parsed.data.deliveryFee,
          discountTotal: parsed.data.discountTotal,
          grandTotal,
          paidAmount: parsed.data.paidAmount,
          paymentMethod: "COD_MANUAL",
          paymentStatus: parsed.data.paymentStatus,
          status,
          items: { create: itemsData },
        },
        select: { id: true, orderNumber: true, status: true },
      });
    });

    return NextResponse.json({ order: created }, { status: 201 });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "VARIANT_NOT_FOUND") {
        return NextResponse.json(
          { error: "One or more selected variants were not found." },
          { status: 400 }
        );
      }
      if (error.message.startsWith("INSUFFICIENT_STOCK:")) {
        const name = error.message.slice("INSUFFICIENT_STOCK:".length);
        return NextResponse.json(
          { error: `Insufficient stock to confirm ${name}.` },
          { status: 409 }
        );
      }
    }
    return handleApiError(error, "Failed to create offline order.");
  }
}
