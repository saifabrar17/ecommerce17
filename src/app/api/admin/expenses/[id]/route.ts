import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { ensureAdminApi, handleApiError } from "@/lib/admin-api";

const updateExpenseSchema = z.object({
  title: z.string().trim().min(2).max(160).optional(),
  category: z
    .enum([
      "ADS_MARKETING",
      "PACKAGING",
      "SHIPPING_LOSS",
      "RENT_UTILITIES",
      "OTHER",
    ])
    .optional(),
  amountBdt: z.number().int().min(1).optional(),
  expenseDate: z.string().optional(),
  note: z.string().trim().max(500).optional().nullable(),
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
    const parsed = updateExpenseSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid expense update." },
        { status: 400 }
      );
    }

    const expense = await db.businessExpense.update({
      where: { id },
      data: {
        ...(parsed.data.title !== undefined ? { title: parsed.data.title } : {}),
        ...(parsed.data.category !== undefined
          ? { category: parsed.data.category }
          : {}),
        ...(parsed.data.amountBdt !== undefined
          ? { amountBdt: parsed.data.amountBdt }
          : {}),
        ...(parsed.data.expenseDate
          ? { expenseDate: new Date(parsed.data.expenseDate) }
          : {}),
        ...(parsed.data.note !== undefined ? { note: parsed.data.note } : {}),
      },
    });

    return NextResponse.json({ expense });
  } catch (error) {
    return handleApiError(error, "Failed to update expense.");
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
    await db.businessExpense.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    return handleApiError(error, "Failed to delete expense.");
  }
}
