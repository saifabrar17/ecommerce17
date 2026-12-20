import { NextResponse } from "next/server";
import { z } from "zod";
import { PurchaseStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { ensureAdminApi, handleApiError } from "@/lib/admin-api";

const purchaseItemInputSchema = z.object({
  variantId: z.string().trim().min(1, "Variant is required"),
  quantity: z.coerce.number().int().min(1, "Quantity must be at least 1"),
  unitCostRmb: z.coerce.number().min(0, "Unit cost RMB must be >= 0"),
  unitLandedCostBdt: z.coerce.number().int().min(0).optional(),
});

export const purchaseCreateSchema = z.object({
  purchaseNumber: z.string().trim().min(1, "Purchase number is required").max(80),
  supplierName: z.string().trim().min(1, "Supplier name is required").max(120),
  purchaseDate: z.string().optional(),
  exchangeRate: z.coerce.number().positive("Exchange rate must be > 0"),
  shippingCostBdt: z.coerce.number().int().min(0).default(0),
  customsOtherBdt: z.coerce.number().int().min(0).default(0),
  notes: z.string().trim().max(2000).optional().nullable(),
  items: z.array(purchaseItemInputSchema).min(1, "At least one item is required"),
});

export function computePurchaseTotals<
  T extends { quantity: number; unitCostRmb: number; unitLandedCostBdt?: number },
>(input: {
  exchangeRate: number;
  shippingCostBdt: number;
  customsOtherBdt: number;
  items: T[];
}) {
  const totalQty = input.items.reduce((sum, item) => sum + item.quantity, 0);
  const extraBdt = input.shippingCostBdt + input.customsOtherBdt;
  const extraPerUnit = totalQty > 0 ? extraBdt / totalQty : 0;

  let totalItemsBdt = 0;
  const computedItems = input.items.map((item) => {
    const baseBdt = item.unitCostRmb * input.exchangeRate;
    const unitLandedCostBdt =
      item.unitLandedCostBdt !== undefined
        ? item.unitLandedCostBdt
        : Math.round(baseBdt + extraPerUnit);
    totalItemsBdt += Math.round(baseBdt * item.quantity);
    return {
      ...item,
      unitLandedCostBdt,
    };
  });

  const totalCostBdt = totalItemsBdt + extraBdt;
  return { computedItems, totalCostBdt };
}

export async function GET() {
  const { errorResponse } = await ensureAdminApi();
  if (errorResponse) return errorResponse;

  try {
    const purchases = await db.purchaseOrder.findMany({
      orderBy: [{ purchaseDate: "desc" }, { createdAt: "desc" }],
      include: {
        items: {
          include: {
            variant: {
              select: {
                id: true,
                sku: true,
                label: true,
                requiresSerial: true,
                stockQty: true,
                product: { select: { id: true, name: true } },
              },
            },
            inventoryUnits: {
              orderBy: { createdAt: "asc" },
              select: { id: true, imeiOrSerial: true, status: true },
            },
          },
        },
      },
    });

    return NextResponse.json({ purchases });
  } catch (error) {
    return handleApiError(error, "Failed to load purchase orders.");
  }
}

export async function POST(request: Request) {
  const { errorResponse } = await ensureAdminApi();
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const parsed = purchaseCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid purchase data" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const purchaseDate = data.purchaseDate ? new Date(data.purchaseDate) : new Date();
    if (Number.isNaN(purchaseDate.getTime())) {
      return NextResponse.json({ error: "Invalid purchase date." }, { status: 400 });
    }

    const { computedItems, totalCostBdt } = computePurchaseTotals(data);

    const purchase = await db.purchaseOrder.create({
      data: {
        purchaseNumber: data.purchaseNumber,
        supplierName: data.supplierName,
        purchaseDate,
        exchangeRate: data.exchangeRate,
        shippingCostBdt: data.shippingCostBdt,
        customsOtherBdt: data.customsOtherBdt,
        totalCostBdt,
        status: PurchaseStatus.ORDERED,
        notes: data.notes || null,
        items: {
          create: computedItems.map((item) => ({
            variantId: item.variantId,
            quantity: item.quantity,
            unitCostRmb: item.unitCostRmb,
            unitLandedCostBdt: item.unitLandedCostBdt,
          })),
        },
      },
      include: {
        items: {
          include: {
            variant: {
              select: {
                id: true,
                sku: true,
                label: true,
                requiresSerial: true,
                stockQty: true,
                product: { select: { id: true, name: true } },
              },
            },
            inventoryUnits: {
              select: { id: true, imeiOrSerial: true, status: true },
            },
          },
        },
      },
    });

    return NextResponse.json({ purchase }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to create purchase order.");
  }
}
