import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { ensureAdminApi, handleApiError } from "@/lib/admin-api";

const specUpdateSchema = z.object({
  group: z.string().trim().min(1).max(60).optional(),
  keyName: z.string().trim().min(1).max(80).optional(),
  sortOrder: z.coerce.number().int().min(0).max(9999).optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string; specId: string }> }
) {
  const { errorResponse } = await ensureAdminApi();
  if (errorResponse) return errorResponse;

  try {
    const { id: categoryId, specId } = await context.params;
    const body = await request.json();
    const parsed = specUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid spec template data" },
        { status: 400 }
      );
    }

    const existing = await db.categorySpecTemplate.findFirst({
      where: { id: specId, categoryId },
      select: { id: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "Spec template not found." }, { status: 404 });
    }

    const specTemplate = await db.categorySpecTemplate.update({
      where: { id: specId },
      data: parsed.data,
    });

    return NextResponse.json({ specTemplate });
  } catch (error) {
    return handleApiError(error, "Failed to update spec template.");
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string; specId: string }> }
) {
  const { errorResponse } = await ensureAdminApi();
  if (errorResponse) return errorResponse;

  try {
    const { id: categoryId, specId } = await context.params;
    const existing = await db.categorySpecTemplate.findFirst({
      where: { id: specId, categoryId },
      select: { id: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "Spec template not found." }, { status: 404 });
    }

    await db.categorySpecTemplate.delete({ where: { id: specId } });
    return NextResponse.json({ success: true });
  } catch (error) {
    return handleApiError(error, "Failed to delete spec template.");
  }
}
