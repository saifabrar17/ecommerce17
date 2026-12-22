import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";

const alertSchema = z.object({
  productId: z.string().trim().min(1),
  variantId: z.string().trim().min(1).optional().nullable(),
  phoneOrEmail: z
    .string()
    .trim()
    .min(5, "Enter a valid phone number or email address.")
    .max(120),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = alertSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid input." },
        { status: 400 }
      );
    }

    const product = await db.product.findFirst({
      where: { id: parsed.data.productId, isPublished: true },
      select: { id: true },
    });
    if (!product) {
      return NextResponse.json({ error: "Product not found." }, { status: 404 });
    }

    const alert = await db.stockAlert.create({
      data: {
        productId: product.id,
        variantId: parsed.data.variantId || null,
        phoneOrEmail: parsed.data.phoneOrEmail,
      },
      select: { id: true, createdAt: true },
    });

    return NextResponse.json({ alert }, { status: 201 });
  } catch (error) {
    console.error("Stock alert error:", error);
    return NextResponse.json(
      { error: "Unable to save restock alert right now." },
      { status: 500 }
    );
  }
}
