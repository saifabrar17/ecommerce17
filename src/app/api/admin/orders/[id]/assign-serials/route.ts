import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { ensureAdminApi, handleApiError } from "@/lib/admin-api";

const assignSchema = z.object({
  orderItemId: z.string().trim().min(1),
  unitIds: z.array(z.string().trim().min(1)),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { errorResponse } = await ensureAdminApi();
  if (errorResponse) return errorResponse;

  try {
    const { id: orderId } = await context.params;
    const body = await request.json();
    const parsed = assignSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid assignment payload." },
        { status: 400 }
      );
    }

    const uniqueUnitIds = Array.from(new Set(parsed.data.unitIds));

    await db.$transaction(async (tx) => {
      const orderItem = await tx.orderItem.findFirst({
        where: { id: parsed.data.orderItemId, orderId },
        include: {
          order: { select: { status: true } },
          variant: { select: { id: true, requiresSerial: true } },
          inventoryUnits: { select: { id: true, status: true } },
        },
      });

      if (!orderItem) {
        throw new Error("ORDER_ITEM_NOT_FOUND");
      }

      if (orderItem.order.status === "DELIVERED") {
        throw new Error("ALREADY_DELIVERED");
      }

      if (uniqueUnitIds.length > orderItem.quantity) {
        throw new Error(
          `TOO_MANY:You can assign at most ${orderItem.quantity} unit(s) for this item.`
        );
      }

      // Verify every requested unit belongs to this variant and is available (or already assigned to this item)
      if (uniqueUnitIds.length > 0) {
        const units = await tx.inventoryUnit.findMany({
          where: {
            id: { in: uniqueUnitIds },
            variantId: orderItem.variantId,
            status: "IN_STOCK",
            OR: [{ orderItemId: null }, { orderItemId: orderItem.id }],
          },
          select: { id: true },
        });
        if (units.length !== uniqueUnitIds.length) {
          throw new Error("UNIT_UNAVAILABLE");
        }
      }

      // Release previously assigned units that are no longer in the list
      await tx.inventoryUnit.updateMany({
        where: {
          orderItemId: orderItem.id,
          id: { notIn: uniqueUnitIds },
          status: "IN_STOCK",
        },
        data: { orderItemId: null },
      });

      // Assign selected units atomically with availability guard
      if (uniqueUnitIds.length > 0) {
        const assigned = await tx.inventoryUnit.updateMany({
          where: {
            id: { in: uniqueUnitIds },
            variantId: orderItem.variantId,
            status: "IN_STOCK",
            OR: [{ orderItemId: null }, { orderItemId: orderItem.id }],
          },
          data: { orderItemId: orderItem.id },
        });
        if (assigned.count !== uniqueUnitIds.length) {
          throw new Error("UNIT_UNAVAILABLE");
        }
      }
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "ORDER_ITEM_NOT_FOUND") {
        return NextResponse.json({ error: "Order item not found." }, { status: 404 });
      }
      if (error.message === "ALREADY_DELIVERED") {
        return NextResponse.json(
          { error: "Cannot reassign serials on a delivered order." },
          { status: 400 }
        );
      }
      if (error.message === "UNIT_UNAVAILABLE") {
        return NextResponse.json(
          { error: "One or more selected IMEI/serial units are no longer available." },
          { status: 409 }
        );
      }
      if (error.message.startsWith("TOO_MANY:")) {
        return NextResponse.json(
          { error: error.message.slice("TOO_MANY:".length) },
          { status: 400 }
        );
      }
    }
    return handleApiError(error, "Failed to assign IMEI/serial units.");
  }
}
