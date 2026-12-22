import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { ensureAdminApi, handleApiError } from "@/lib/admin-api";

const updateReturnSchema = z.object({
  status: z.enum(["REQUESTED", "APPROVED", "RECEIVED", "REFUNDED", "REJECTED"]).optional(),
  refundAmountBdt: z.number().int().min(0).optional(),
  adminNote: z.string().trim().max(500).optional().nullable(),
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
    const parsed = updateReturnSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid update." },
        { status: 400 }
      );
    }

    const updated = await db.orderReturn.update({
      where: { id },
      data: parsed.data,
    });

    return NextResponse.json({ orderReturn: updated });
  } catch (error) {
    return handleApiError(error, "Failed to update return.");
  }
}
