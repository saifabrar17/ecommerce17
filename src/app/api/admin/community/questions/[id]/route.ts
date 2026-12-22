import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { ensureAdminApi, handleApiError } from "@/lib/admin-api";

const updateQuestionSchema = z.object({
  answer: z.string().trim().min(2, "Answer cannot be empty").max(1500),
  isPublished: z.boolean().default(true),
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
    const parsed = updateQuestionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid answer." },
        { status: 400 }
      );
    }

    const updated = await db.productQuestion.update({
      where: { id },
      data: {
        answer: parsed.data.answer,
        isPublished: parsed.data.isPublished,
        answeredAt: new Date(),
      },
    });

    return NextResponse.json({ question: updated });
  } catch (error) {
    return handleApiError(error, "Failed to answer question.");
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
    await db.productQuestion.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    return handleApiError(error, "Failed to delete question.");
  }
}
