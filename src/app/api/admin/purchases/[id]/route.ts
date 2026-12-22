import { NextResponse } from "next/server";
import { z } from "zod";
import { PurchaseStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { ensureAdminApi, handleApiError } from "@/lib/admin-api";
import { computePurchaseTotals, purchaseCreateSchema } from "../route";

const purchasePatchSchema = purchaseCreateSchema.partial().extend({
  status: z.nativeEnum(PurchaseStatus).optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { errorResponse } = await ensureAdminApi();
  if (errorResponse) return errorResponse;

  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = purchasePatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid purchase update" },
        { status: 400 }
      );
    }

    const data = parsed.data;

    const updated = await db.$transaction(async (tx) => {
      const existing = await tx.purchaseOrder.findUnique({
        where: { id },
        include: {
          items: {
            include: {
              variant: { select: { id: true, requiresSerial: true } },
            },
          },
        },
      });

      if (!existing) {
        throw new Error("NOT_FOUND");
      }

      if (
        existing.status === PurchaseStatus.RECEIVED &&
        data.status &&
        data.status !== PurchaseStatus.RECEIVED
      ) {
        throw new Error("ALREADY_RECEIVED");
      }

      if (
        existing.status === PurchaseStatus.CANCELLED &&
        data.status &&
        data.status !== PurchaseStatus.CANCELLED
      ) {
        throw new Error("ALREADY_CANCELLED");
      }

      // If items/costs are edited while still ORDERED/IN_TRANSIT
      if (data.items && existing.status !== PurchaseStatus.RECEIVED) {
        const exchangeRate =
          data.exchangeRate ?? Number(existing.exchangeRate.toString());
        const shippingCostBdt = data.shippingCostBdt ?? existing.shippingCostBdt;
        const customsOtherBdt = data.customsOtherBdt ?? existing.customsOtherBdt;
        const { computedItems, totalCostBdt } = computePurchaseTotals({
          exchangeRate,
          shippingCostBdt,
          customsOtherBdt,
          items: data.items,
        });

        await tx.purchaseItem.deleteMany({ where: { purchaseOrderId: id } });
        await tx.purchaseItem.createMany({
          data: computedItems.map((item) => ({
            purchaseOrderId: id,
            variantId: item.variantId,
            quantity: item.quantity,
            unitCostRmb: item.unitCostRmb,
            unitLandedCostBdt: item.unitLandedCostBdt,
          })),
        });

        await tx.purchaseOrder.update({
          where: { id },
          data: {
            totalCostBdt,
            exchangeRate,
            shippingCostBdt,
            customsOtherBdt,
          },
        });
      }

      // Atomic status claim + stock increment when transitioning to RECEIVED
      const transitioningToReceived =
        data.status === PurchaseStatus.RECEIVED &&
        existing.status !== PurchaseStatus.RECEIVED;

      if (transitioningToReceived) {
        const claimed = await tx.purchaseOrder.updateMany({
          where: { id, status: { not: PurchaseStatus.RECEIVED } },
          data: { status: PurchaseStatus.RECEIVED },
        });
        if (claimed.count === 0) {
          throw new Error("ALREADY_RECEIVED");
        }

        const currentItems = await tx.purchaseItem.findMany({
          where: { purchaseOrderId: id },
        });
        for (const item of currentItems) {
          await tx.productVariant.update({
            where: { id: item.variantId },
            data: {
              stockQty: { increment: item.quantity },
            },
          });
        }
      }

      return tx.purchaseOrder.update({
        where: { id },
        data: {
          ...(data.purchaseNumber !== undefined
            ? { purchaseNumber: data.purchaseNumber }
            : {}),
          ...(data.supplierName !== undefined
            ? { supplierName: data.supplierName }
            : {}),
          ...(data.purchaseDate !== undefined
            ? { purchaseDate: new Date(data.purchaseDate) }
            : {}),
          ...(data.notes !== undefined ? { notes: data.notes || null } : {}),
          ...(data.status !== undefined ? { status: data.status } : {}),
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
                orderBy: { createdAt: "asc" },
                select: { id: true, imeiOrSerial: true, status: true },
              },
            },
          },
        },
      });
    });

    return NextResponse.json({ purchase: updated });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "NOT_FOUND") {
        return NextResponse.json({ error: "Purchase order not found." }, { status: 404 });
      }
      if (error.message === "ALREADY_RECEIVED") {
        return NextResponse.json(
          { error: "Received purchase orders cannot change status." },
          { status: 400 }
        );
      }
      if (error.message === "ALREADY_CANCELLED") {
        return NextResponse.json(
          { error: "Cancelled purchase orders cannot be reopened." },
          { status: 400 }
        );
      }
    }
    return handleApiError(error, "Failed to update purchase order.");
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
    const existing = await db.purchaseOrder.findUnique({
      where: { id },
      select: { status: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "Purchase order not found." }, { status: 404 });
    }

    if (existing.status === PurchaseStatus.RECEIVED) {
      return NextResponse.json(
        { error: "Cannot delete a received purchase order that already incremented stock." },
        { status: 400 }
      );
    }

    await db.purchaseOrder.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    return handleApiError(error, "Failed to delete purchase order.");
  }
}
