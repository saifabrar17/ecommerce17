import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { ensureAdminApi, handleApiError } from "@/lib/admin-api";
import { addMonths } from "@/lib/order-utils";

const patchOrderSchema = z.object({
  deliveryFee: z.number().int().min(0).optional(),
  discountTotal: z.number().int().min(0).optional(),
  paidAmount: z.number().int().min(0).optional(),
  note: z.string().trim().max(500).optional().nullable(),
  adminNote: z.string().trim().max(1000).optional().nullable(),
  paymentStatus: z.enum(["UNPAID", "PARTIAL_PAID", "PAID", "REFUNDED"]).optional(),
  status: z
    .enum([
      "PENDING_CONFIRMATION",
      "CONFIRMED",
      "SOURCING_CHINA",
      "IN_TRANSIT",
      "ARRIVED_BD",
      "PACKED",
      "SHIPPED",
      "DELIVERED",
      "RETURNED",
      "CANCELLED",
    ])
    .optional(),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { errorResponse } = await ensureAdminApi();
  if (errorResponse) return errorResponse;

  try {
    const { id } = await context.params;
    const order = await db.order.findUnique({
      where: { id },
      include: {
        items: {
          include: {
            variant: {
              select: {
                id: true,
                stockQty: true,
                requiresSerial: true,
                warrantyMonths: true,
              },
            },
            inventoryUnits: {
              select: {
                id: true,
                imeiOrSerial: true,
                status: true,
                warrantyStartsAt: true,
                warrantyEndsAt: true,
              },
            },
          },
        },
        returns: {
          orderBy: { createdAt: "desc" },
          include: {
            items: true,
          },
        },
      },
    });

    if (!order) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }

    // Fetch available IN_STOCK InventoryUnits for serialized items
    const serialVariantIds = Array.from(
      new Set(
        order.items
          .filter((item) => item.variant.requiresSerial)
          .map((item) => item.variantId)
      )
    );

    const [phoneOrders, availableUnits] = await Promise.all([
      db.order.findMany({
        where: {
          customerPhone: order.customerPhone,
          id: { not: order.id },
        },
        select: {
          id: true,
          orderNumber: true,
          status: true,
          grandTotal: true,
          createdAt: true,
        },
        orderBy: { createdAt: "desc" },
      }),
      serialVariantIds.length > 0
        ? db.inventoryUnit.findMany({
            where: {
              variantId: { in: serialVariantIds },
              status: "IN_STOCK",
              orderItemId: null,
            },
            select: {
              id: true,
              variantId: true,
              imeiOrSerial: true,
            },
            orderBy: { createdAt: "asc" },
          })
        : Promise.resolve([]),
    ]);

    const phoneHistory = {
      totalPrevious: phoneOrders.length,
      deliveredCount: phoneOrders.filter((o) => o.status === "DELIVERED").length,
      cancelledCount: phoneOrders.filter((o) => o.status === "CANCELLED").length,
      returnedCount: phoneOrders.filter((o) => o.status === "RETURNED").length,
      recentOrders: phoneOrders.slice(0, 5),
    };

    return NextResponse.json({ order, phoneHistory, availableUnits });
  } catch (error) {
    return handleApiError(error, "Failed to load order details.");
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
    const parsed = patchOrderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid order update." },
        { status: 400 }
      );
    }

    const updated = await db.$transaction(async (tx) => {
      const existing = await tx.order.findUnique({
        where: { id },
        include: {
          items: {
            include: {
              variant: {
                select: {
                  id: true,
                  stockQty: true,
                  requiresSerial: true,
                  warrantyMonths: true,
                },
              },
              inventoryUnits: {
                select: { id: true, status: true, warrantyStartsAt: true },
              },
            },
          },
        },
      });

      if (!existing) {
        throw new Error("NOT_FOUND");
      }

      const nextStatus = parsed.data.status ?? existing.status;
      const deliveryFee = parsed.data.deliveryFee ?? existing.deliveryFee;
      const discountTotal = parsed.data.discountTotal ?? existing.discountTotal;
      const grandTotal = Math.max(0, existing.subtotal + deliveryFee - discountTotal);

      // 1. Atomic status claim + stock deduction when confirming PENDING_CONFIRMATION -> CONFIRMED
      if (
        existing.status === "PENDING_CONFIRMATION" &&
        nextStatus === "CONFIRMED"
      ) {
        const claimed = await tx.order.updateMany({
          where: { id, status: "PENDING_CONFIRMATION" },
          data: { status: "CONFIRMED" },
        });
        if (claimed.count === 0) {
          throw new Error("STATUS_CHANGED");
        }

        for (const item of existing.items) {
          if (item.itemFulfillmentMode === "IN_STOCK") {
            const dec = await tx.productVariant.updateMany({
              where: {
                id: item.variantId,
                stockQty: { gte: item.quantity },
              },
              data: {
                stockQty: { decrement: item.quantity },
              },
            });
            if (dec.count === 0) {
              throw new Error(
                `INSUFFICIENT_STOCK:${item.productTitle} (${item.variantLabel}) — need ${item.quantity}, only ${item.variant.stockQty} in stock.`
              );
            }
          }
        }
      }

      // 2. Enforce IMEI / Serial assignment before SHIPPED or DELIVERED for requiresSerial items
      if (nextStatus === "SHIPPED" || nextStatus === "DELIVERED") {
        for (const item of existing.items) {
          if (item.variant.requiresSerial) {
            if (item.inventoryUnits.length < item.quantity) {
              throw new Error(
                `SERIAL_REQUIRED:Assign ${item.quantity} IMEI/serial unit(s) for ${item.productTitle} (${item.variantLabel}) before marking ${nextStatus}.`
              );
            }
          }
        }
      }

      // 3. When marked DELIVERED, atomically claim transition, mark assigned InventoryUnits as SOLD and activate warranty
      if (nextStatus === "DELIVERED" && existing.status !== "DELIVERED") {
        const claimedDelivered = await tx.order.updateMany({
          where: { id, status: { not: "DELIVERED" } },
          data: { status: "DELIVERED" },
        });
        if (claimedDelivered.count === 0) {
          throw new Error("STATUS_CHANGED");
        }

        const now = new Date();
        for (const item of existing.items) {
          if (item.inventoryUnits.length > 0) {
            const warrantyEndsAt =
              item.variant.warrantyMonths > 0
                ? addMonths(now, item.variant.warrantyMonths)
                : null;
            await tx.inventoryUnit.updateMany({
              where: { orderItemId: item.id },
              data: {
                status: "SOLD",
                warrantyStartsAt: now,
                warrantyEndsAt,
              },
            });
          }
        }
      }

      return tx.order.update({
        where: { id },
        data: {
          deliveryFee,
          discountTotal,
          grandTotal,
          paidAmount: parsed.data.paidAmount ?? existing.paidAmount,
          note: parsed.data.note !== undefined ? parsed.data.note : existing.note,
          adminNote:
            parsed.data.adminNote !== undefined
              ? parsed.data.adminNote
              : existing.adminNote,
          paymentStatus: parsed.data.paymentStatus ?? existing.paymentStatus,
          status: nextStatus,
        },
      });
    });

    return NextResponse.json({ order: updated });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "NOT_FOUND") {
        return NextResponse.json({ error: "Order not found." }, { status: 404 });
      }
      if (error.message === "STATUS_CHANGED") {
        return NextResponse.json(
          { error: "Order status was already updated by another request. Please refresh." },
          { status: 409 }
        );
      }
      if (error.message.startsWith("INSUFFICIENT_STOCK:")) {
        return NextResponse.json(
          { error: error.message.slice("INSUFFICIENT_STOCK:".length) },
          { status: 409 }
        );
      }
      if (error.message.startsWith("SERIAL_REQUIRED:")) {
        return NextResponse.json(
          { error: error.message.slice("SERIAL_REQUIRED:".length) },
          { status: 400 }
        );
      }
    }
    return handleApiError(error, "Failed to update order.");
  }
}
