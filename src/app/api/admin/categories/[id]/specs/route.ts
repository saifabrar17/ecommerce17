import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { ensureAdminApi, handleApiError } from "@/lib/admin-api";

const specCreateSchema = z.object({
  group: z.string().trim().min(1, "Spec group is required").max(60),
  keyName: z.string().trim().min(1, "Spec key name is required").max(80),
  sortOrder: z.coerce.number().int().min(0).max(9999).default(0),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { errorResponse } = await ensureAdminApi();
  if (errorResponse) return errorResponse;

  try {
    const { id: categoryId } = await context.params;
    const body = await request.json();
    const parsed = specCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid spec template data" },
        { status: 400 }
      );
    }

    const specTemplate = await db.categorySpecTemplate.create({
      data: {
        categoryId,
        group: parsed.data.group,
        keyName: parsed.data.keyName,
        sortOrder: parsed.data.sortOrder,
      },
    });

    return NextResponse.json({ specTemplate }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to create spec template.");
  }
}
