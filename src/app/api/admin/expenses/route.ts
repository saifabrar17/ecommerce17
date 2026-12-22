import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { ensureAdminApi, handleApiError } from "@/lib/admin-api";

const expenseSchema = z.object({
  title: z.string().trim().min(2, "Title is required").max(160),
  category: z.enum([
    "ADS_MARKETING",
    "PACKAGING",
    "SHIPPING_LOSS",
    "RENT_UTILITIES",
    "OTHER",
  ]),
  amountBdt: z.number().int().min(1, "Amount must be greater than 0"),
  expenseDate: z.string().optional(),
  note: z.string().trim().max(500).optional().nullable(),
});

export async function GET() {
  const { errorResponse } = await ensureAdminApi();
  if (errorResponse) return errorResponse;

  try {
    const expenses = await db.businessExpense.findMany({
      orderBy: [{ expenseDate: "desc" }, { createdAt: "desc" }],
    });
    return NextResponse.json({ expenses });
  } catch (error) {
    return handleApiError(error, "Failed to load business expenses.");
  }
}

export async function POST(request: Request) {
  const { errorResponse } = await ensureAdminApi();
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const parsed = expenseSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid expense data." },
        { status: 400 }
      );
    }

    const expense = await db.businessExpense.create({
      data: {
        title: parsed.data.title,
        category: parsed.data.category,
        amountBdt: parsed.data.amountBdt,
        expenseDate: parsed.data.expenseDate
          ? new Date(parsed.data.expenseDate)
          : new Date(),
        note: parsed.data.note || null,
      },
    });

    return NextResponse.json({ expense }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to create expense.");
  }
}
