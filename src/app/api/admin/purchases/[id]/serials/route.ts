import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { ensureAdminApi, handleApiError } from "@/lib/admin-api";

const serialBatchSchema = z.object({
  purchaseItemId: z.string().trim().min(1),
  serials: z
    .array(z.string().trim().min(1))
    .min(1, "Enter at least one IMEI or serial number"),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { errorResponse } = await ensureAdminApi();
  if (errorResponse) return errorResponse;

  try {
    const { id: purchaseOrderId } = await context.params;
    const body = await request.json();
    const parsed = serialBatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid serials payload" },
        { status: 400 }
      );
    }

    const uniqueSerials = Array.from(
      new Set(parsed.data.serials.map((s) => s.trim()).filter(Boolean))
    );

    if (uniqueSerials.length !== parsed.data.serials.length) {
      return NextResponse.json(
        { error: "Duplicate IMEI/serial numbers detected in your input." },
        { status: 400 }
      );
    }

    const item = await db.purchaseItem.findFirst({
      where: { id: parsed.data.purchaseItemId, purchaseOrderId },
      include: {
        purchaseOrder: { select: { status: true } },
        variant: { select: { id: true, requiresSerial: true } },
        inventoryUnits: { select: { id: true } },
      },
    });

    if (!item) {
      return NextResponse.json({ error: "Purchase item not found." }, { status: 404 });
    }

    if (item.purchaseOrder.status !== "RECEIVED") {
      return NextResponse.json(
        { error: "Mark the purchase order as RECEIVED before registering IMEI/serials." },
        { status: 400 }
      );
    }

    if (!item.variant.requiresSerial) {
      return NextResponse.json(
        { error: "This variant does not require IMEI/serial tracking." },
        { status: 400 }
      );
    }

    const remainingSlots = item.quantity - item.inventoryUnits.length;
    if (uniqueSerials.length > remainingSlots) {
      return NextResponse.json(
        {
          error: `Only ${remainingSlots} serial slot(s) remaining for this purchase item (qty ${item.quantity}).`,
        },
        { status: 400 }
      );
    }

    const createdUnits = await db.$transaction(async (tx) => {
      const units = [];
      for (const serial of uniqueSerials) {
        const unit = await tx.inventoryUnit.create({
          data: {
            variantId: item.variant.id,
            purchaseItemId: item.id,
            imeiOrSerial: serial,
            status: "IN_STOCK",
          },
          select: { id: true, imeiOrSerial: true, status: true },
        });
        units.push(unit);
      }
      return units;
    });

    return NextResponse.json({ units: createdUnits }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to register IMEI/serial numbers.");
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { errorResponse } = await ensureAdminApi();
  if (errorResponse) return errorResponse;

  try {
    const { id: purchaseOrderId } = await context.params;
    const { searchParams } = new URL(request.url);
    const unitId = searchParams.get("unitId");
    if (!unitId) {
      return NextResponse.json({ error: "unitId is required." }, { status: 400 });
    }

    const unit = await db.inventoryUnit.findFirst({
      where: {
        id: unitId,
        purchaseItem: { purchaseOrderId },
      },
      select: { id: true, status: true, orderItemId: true },
    });

    if (!unit) {
      return NextResponse.json({ error: "Inventory unit not found." }, { status: 404 });
    }

    if (unit.status !== "IN_STOCK" || unit.orderItemId) {
      return NextResponse.json(
        { error: "Cannot remove an IMEI/serial unit that is already assigned or sold." },
        { status: 400 }
      );
    }

    await db.inventoryUnit.delete({ where: { id: unitId } });
    return NextResponse.json({ success: true });
  } catch (error) {
    return handleApiError(error, "Failed to remove IMEI/serial unit.");
  }
}
