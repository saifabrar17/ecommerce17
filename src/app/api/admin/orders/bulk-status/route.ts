import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { ensureAdminApi, handleApiError } from "@/lib/admin-api";

const bulkStatusSchema = z.object({
  orderIds: z.array(z.string().trim().min(1)).min(1),
  status: z.enum([
    "SOURCING_CHINA",
    "IN_TRANSIT",
    "ARRIVED_BD",
    "PACKED",
  ]),
});

export async function POST(request: Request) {
  const { errorResponse } = await ensureAdminApi();
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const parsed = bulkStatusSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid bulk update payload." },
        { status: 400 }
      );
    }

    const result = await db.order.updateMany({
      where: {
        id: { in: parsed.data.orderIds },
        status: {
          notIn: ["PENDING_CONFIRMATION", "DELIVERED", "RETURNED", "CANCELLED"],
        },
      },
      data: {
        status: parsed.data.status,
      },
    });

    return NextResponse.json({ updatedCount: result.count });
  } catch (error) {
    return handleApiError(error, "Failed to bulk update order statuses.");
  }
}
