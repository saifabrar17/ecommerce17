import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { ensureAdminApi, handleApiError } from "@/lib/admin-api";

const updateClaimSchema = z.object({
  claimStatus: z
    .enum([
      "OPEN",
      "DIAGNOSING",
      "SENT_FOR_REPAIR",
      "REPLACED",
      "RESOLVED",
      "REJECTED",
    ])
    .optional(),
  resolutionNote: z.string().trim().max(1000).optional().nullable(),
  replacementUnitId: z.string().trim().min(1).optional().nullable(),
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
    const parsed = updateClaimSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid claim update." },
        { status: 400 }
      );
    }

    const isResolved =
      parsed.data.claimStatus === "RESOLVED" ||
      parsed.data.claimStatus === "REPLACED" ||
      parsed.data.claimStatus === "REJECTED";

    const updated = await db.warrantyClaim.update({
      where: { id },
      data: {
        ...(parsed.data.claimStatus ? { claimStatus: parsed.data.claimStatus } : {}),
        ...(parsed.data.resolutionNote !== undefined
          ? { resolutionNote: parsed.data.resolutionNote }
          : {}),
        ...(parsed.data.replacementUnitId !== undefined
          ? { replacementUnitId: parsed.data.replacementUnitId }
          : {}),
        ...(isResolved ? { resolvedAt: new Date() } : {}),
      },
    });

    return NextResponse.json({ claim: updated });
  } catch (error) {
    return handleApiError(error, "Failed to update warranty claim.");
  }
}
