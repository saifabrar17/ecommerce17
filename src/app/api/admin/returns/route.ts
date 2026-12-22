import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { ensureAdminApi, handleApiError } from "@/lib/admin-api";

const createReturnSchema = z.object({
  orderId: z.string().trim().min(1),
  reason: z.string().trim().min(3, "Return reason is required").max(500),
  condition: z.enum(["RESELLABLE", "DEFECTIVE", "DAMAGED"]),
  refundAmountBdt: z.number().int().min(0).default(0),
  restocked: z.boolean().default(false),
  adminNote: z.string().trim().max(500).optional(),
  items: z
    .array(
      z.object({
        orderItemId: z.string().trim().min(1),
        quantity: z.number().int().min(1),
      })
    )
    .min(1, "Select at least one item to return."),
});

export async function GET() {
  const { errorResponse } = await ensureAdminApi();
  if (errorResponse) return errorResponse;

  try {
    const [returns, deliveredOrders] = await Promise.all([
      db.orderReturn.findMany({
        orderBy: { createdAt: "desc" },
        include: {
          order: {
            select: {
              id: true,
              orderNumber: true,
              customerName: true,
              customerPhone: true,
              grandTotal: true,
            },
          },
          items: {
            include: {
              orderItem: {
                select: {
                  id: true,
                  productTitle: true,
                  variantLabel: true,
                  quantity: true,
                  unitPriceBdt: true,
                  unitLandedCostBdt: true,
                },
              },
            },
          },
        },
      }),
      db.order.findMany({
        where: { status: { in: ["DELIVERED", "RETURNED"] } },
        orderBy: { updatedAt: "desc" },
        take: 50,
        select: {
          id: true,
          orderNumber: true,
          customerName: true,
          customerPhone: true,
          items: {
            select: {
              id: true,
              productTitle: true,
              variantLabel: true,
              quantity: true,
              unitPriceBdt: true,
            },
          },
        },
      }),
    ]);

    return NextResponse.json({ returns, deliveredOrders });
  } catch (error) {
    return handleApiError(error, "Failed to load returns.");
  }
}

export async function POST(request: Request) {
  const { errorResponse } = await ensureAdminApi();
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const parsed = createReturnSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid return payload." },
        { status: 400 }
      );
    }

    const shouldRestock =
      parsed.data.condition === "RESELLABLE" && parsed.data.restocked;

    const created = await db.$transaction(async (tx) => {
      const order = await tx.order.findUnique({
        where: { id: parsed.data.orderId },
        include: {
          items: {
            include: {
              inventoryUnits: { select: { id: true, status: true } },
            },
          },
        },
      });

      if (!order) {
        throw new Error("ORDER_NOT_FOUND");
      }

      if (order.status !== "DELIVERED" && order.status !== "RETURNED") {
        throw new Error("NOT_DELIVERED");
      }

      const itemById = new Map(order.items.map((i) => [i.id, i]));
      let totalReturnedQty = 0;
      const totalOrderQty = order.items.reduce((s, i) => s + i.quantity, 0);

      for (const line of parsed.data.items) {
        const orderItem = itemById.get(line.orderItemId);
        if (!orderItem) {
          throw new Error("INVALID_ITEM");
        }
        if (line.quantity > orderItem.quantity) {
          throw new Error("QTY_EXCEEDED");
        }
        totalReturnedQty += line.quantity;

        if (shouldRestock) {
          // Atomically restock variant qty
          await tx.productVariant.update({
            where: { id: orderItem.variantId },
            data: { stockQty: { increment: line.quantity } },
          });

          // Release linked InventoryUnit back to IN_STOCK
          const unitsToRestore = orderItem.inventoryUnits
            .slice(0, line.quantity)
            .map((u) => u.id);
          if (unitsToRestore.length > 0) {
            await tx.inventoryUnit.updateMany({
              where: { id: { in: unitsToRestore } },
              data: {
                status: "IN_STOCK",
                orderItemId: null,
                warrantyStartsAt: null,
                warrantyEndsAt: null,
              },
            });
          }
        } else if (
          parsed.data.condition === "DEFECTIVE" ||
          parsed.data.condition === "DAMAGED"
        ) {
          // Mark linked InventoryUnit as DEFECTIVE so its cost is captured as a P&L write-off
          const unitsToWriteOff = orderItem.inventoryUnits
            .slice(0, line.quantity)
            .map((u) => u.id);
          if (unitsToWriteOff.length > 0) {
            await tx.inventoryUnit.updateMany({
              where: { id: { in: unitsToWriteOff } },
              data: { status: "DEFECTIVE" },
            });
          }
        }
      }

      const orderReturn = await tx.orderReturn.create({
        data: {
          orderId: order.id,
          reason: parsed.data.reason,
          condition: parsed.data.condition,
          refundAmountBdt: parsed.data.refundAmountBdt,
          restocked: shouldRestock,
          status: "RECEIVED",
          adminNote: parsed.data.adminNote || null,
          items: {
            create: parsed.data.items.map((l) => ({
              orderItemId: l.orderItemId,
              quantity: l.quantity,
            })),
          },
        },
      });

      if (totalReturnedQty >= totalOrderQty) {
        await tx.order.update({
          where: { id: order.id },
          data: { status: "RETURNED" },
        });
      }

      return orderReturn;
    });

    return NextResponse.json({ orderReturn: created }, { status: 201 });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "ORDER_NOT_FOUND") {
        return NextResponse.json({ error: "Order not found." }, { status: 404 });
      }
      if (error.message === "NOT_DELIVERED") {
        return NextResponse.json(
          { error: "Returns can only be processed for delivered orders." },
          { status: 400 }
        );
      }
      if (error.message === "INVALID_ITEM" || error.message === "QTY_EXCEEDED") {
        return NextResponse.json(
          { error: "Invalid return item or quantity exceeds order quantity." },
          { status: 400 }
        );
      }
    }
    return handleApiError(error, "Failed to process return.");
  }
}
