import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";

const reviewSchema = z.object({
  productId: z.string().trim().min(1),
  orderId: z.string().trim().min(1),
  rating: z.number().int().min(1).max(5),
  comment: z
    .string()
    .trim()
    .min(5, "Please write a short review (at least 5 characters).")
    .max(1200),
});

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json(
      { error: "Please sign in to submit a verified review." },
      { status: 401 }
    );
  }

  try {
    const body = await request.json();
    const parsed = reviewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid review payload." },
        { status: 400 }
      );
    }

    // Strict backend enforcement: user MUST own a DELIVERED order containing this productId.
    const eligibleOrder = await db.order.findFirst({
      where: {
        id: parsed.data.orderId,
        userId: session.user.id,
        status: "DELIVERED",
        items: {
          some: { productId: parsed.data.productId },
        },
      },
      select: { id: true },
    });

    if (!eligibleOrder) {
      return NextResponse.json(
        {
          error:
            "Verified reviews are only allowed for products from your delivered orders.",
        },
        { status: 403 }
      );
    }

    const review = await db.review.create({
      data: {
        productId: parsed.data.productId,
        userId: session.user.id,
        orderId: eligibleOrder.id,
        rating: parsed.data.rating,
        comment: parsed.data.comment,
        isApproved: true,
      },
      select: {
        id: true,
        rating: true,
        comment: true,
        createdAt: true,
      },
    });

    return NextResponse.json({ review }, { status: 201 });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        { error: "You have already reviewed this product for that order." },
        { status: 409 }
      );
    }
    console.error("Create review error:", error);
    return NextResponse.json(
      { error: "Unable to submit review right now." },
      { status: 500 }
    );
  }
}
