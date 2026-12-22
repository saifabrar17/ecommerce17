import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";

const questionSchema = z.object({
  productId: z.string().trim().min(1),
  question: z
    .string()
    .trim()
    .min(8, "Question must be at least 8 characters.")
    .max(600),
});

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json(
      { error: "Please sign in to ask a question." },
      { status: 401 }
    );
  }

  try {
    const body = await request.json();
    const parsed = questionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid question." },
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

    const created = await db.productQuestion.create({
      data: {
        productId: product.id,
        userId: session.user.id,
        question: parsed.data.question,
        isPublished: false,
      },
      select: { id: true, question: true, createdAt: true },
    });

    return NextResponse.json({ question: created }, { status: 201 });
  } catch (error) {
    console.error("Create question error:", error);
    return NextResponse.json(
      { error: "Unable to submit your question right now." },
      { status: 500 }
    );
  }
}
