import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { ensureAdminApi, handleApiError } from "@/lib/admin-api";

export async function GET() {
  const { errorResponse } = await ensureAdminApi();
  if (errorResponse) return errorResponse;

  try {
    const [questions, reviews, alerts] = await Promise.all([
      db.productQuestion.findMany({
        orderBy: [{ isPublished: "asc" }, { createdAt: "desc" }],
        include: {
          product: { select: { id: true, name: true, slug: true } },
          user: { select: { name: true, email: true } },
        },
      }),
      db.review.findMany({
        orderBy: { createdAt: "desc" },
        include: {
          product: { select: { id: true, name: true, slug: true } },
          user: { select: { name: true, email: true } },
          order: { select: { orderNumber: true, status: true } },
        },
      }),
      db.stockAlert.findMany({
        orderBy: { createdAt: "desc" },
        include: {
          product: {
            select: {
              id: true,
              name: true,
              slug: true,
              fulfillmentMode: true,
            },
          },
          variant: { select: { id: true, label: true, sku: true } },
        },
      }),
    ]);

    // Rank restock demand by product
    const demandMap = new Map<
      string,
      {
        productId: string;
        productName: string;
        productSlug: string;
        fulfillmentMode: string;
        requestCount: number;
        contacts: string[];
        latestAt: string;
      }
    >();

    for (const a of alerts) {
      const existing = demandMap.get(a.productId);
      if (existing) {
        existing.requestCount += 1;
        if (existing.contacts.length < 5) {
          existing.contacts.push(a.phoneOrEmail);
        }
      } else {
        demandMap.set(a.productId, {
          productId: a.productId,
          productName: a.product.name,
          productSlug: a.product.slug,
          fulfillmentMode: a.product.fulfillmentMode,
          requestCount: 1,
          contacts: [a.phoneOrEmail],
          latestAt: a.createdAt.toISOString(),
        });
      }
    }

    const restockDemand = Array.from(demandMap.values()).sort(
      (a, b) => b.requestCount - a.requestCount
    );

    return NextResponse.json({ questions, reviews, restockDemand });
  } catch (error) {
    return handleApiError(error, "Failed to load community data.");
  }
}
