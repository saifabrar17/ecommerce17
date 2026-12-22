import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { normalizeBdPhone } from "@/lib/order-utils";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const orderNumber = searchParams.get("orderNumber")?.trim().toUpperCase();
  const rawPhone = searchParams.get("phone")?.trim() ?? "";

  if (!orderNumber || !rawPhone) {
    return NextResponse.json(
      { error: "Both order number and phone number are required." },
      { status: 400 }
    );
  }

  const normalizedPhone = normalizeBdPhone(rawPhone);

  const order = await db.order.findFirst({
    where: {
      orderNumber,
      customerPhone: normalizedPhone,
    },
    select: {
      orderNumber: true,
      customerName: true,
      customerPhone: true,
      division: true,
      district: true,
      address: true,
      orderType: true,
      status: true,
      paymentMethod: true,
      paymentStatus: true,
      subtotal: true,
      deliveryFee: true,
      discountTotal: true,
      grandTotal: true,
      createdAt: true,
      updatedAt: true,
      // Explicitly omit unitLandedCostBdt and adminNote for public tracker!
      items: {
        select: {
          id: true,
          productTitle: true,
          variantLabel: true,
          sku: true,
          quantity: true,
          unitPriceBdt: true,
          itemFulfillmentMode: true,
          product: {
            select: { slug: true },
          },
        },
      },
    },
  });

  if (!order) {
    return NextResponse.json(
      { error: "No order found matching that Order Number and Phone Number." },
      { status: 404 }
    );
  }

  return NextResponse.json({ order });
}
