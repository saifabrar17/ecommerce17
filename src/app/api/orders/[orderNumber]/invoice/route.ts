import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { generateInvoicePdf } from "@/lib/invoice-pdf";
import { normalizeBdPhone } from "@/lib/order-utils";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ orderNumber: string }> }
) {
  const { orderNumber } = await context.params;
  const decodedOrderNumber = decodeURIComponent(orderNumber).trim().toUpperCase();

  if (!decodedOrderNumber) {
    return NextResponse.json(
      { error: "Order number is required." },
      { status: 400 }
    );
  }

  const order = await db.order.findUnique({
    where: { orderNumber: decodedOrderNumber },
    select: {
      id: true,
      orderNumber: true,
      userId: true,
      customerName: true,
      customerPhone: true,
      division: true,
      district: true,
      address: true,
      note: true,
      orderType: true,
      status: true,
      paymentStatus: true,
      subtotal: true,
      deliveryFee: true,
      discountTotal: true,
      grandTotal: true,
      paidAmount: true,
      createdAt: true,
      // Explicitly omit admin-only fields (adminNote, unitLandedCostBdt, costRmb, etc.)
      items: {
        select: {
          id: true,
          productTitle: true,
          variantLabel: true,
          sku: true,
          quantity: true,
          unitPriceBdt: true,
          itemFulfillmentMode: true,
          variant: {
            select: {
              warrantyMonths: true,
            },
          },
          inventoryUnits: {
            select: {
              imeiOrSerial: true,
              warrantyEndsAt: true,
            },
            orderBy: { createdAt: "asc" },
          },
        },
      },
    },
  });

  if (!order) {
    return NextResponse.json({ error: "Order not found." }, { status: 404 });
  }

  const session = await auth();
  const isAdmin = session?.user?.role === "ADMIN";
  const isOwner = Boolean(session?.user?.id && order.userId === session.user.id);

  if (!isAdmin && !isOwner) {
    const rawPhone = request.nextUrl.searchParams.get("phone")?.trim() ?? "";
    if (!rawPhone) {
      return NextResponse.json(
        {
          error:
            "Unauthorized. Sign in or provide the matching phone number to download this invoice.",
        },
        { status: 401 }
      );
    }

    const normalizedInputPhone = normalizeBdPhone(rawPhone);
    const normalizedOrderPhone = normalizeBdPhone(order.customerPhone);

    if (
      !normalizedInputPhone ||
      normalizedInputPhone !== normalizedOrderPhone
    ) {
      return NextResponse.json(
        { error: "Forbidden. Phone number does not match this order." },
        { status: 403 }
      );
    }
  }

  const pdfBytes = await generateInvoicePdf({
    orderNumber: order.orderNumber,
    createdAt: order.createdAt,
    status: order.status,
    orderType: order.orderType,
    paymentStatus: order.paymentStatus,
    customerName: order.customerName,
    customerPhone: order.customerPhone,
    division: order.division,
    district: order.district,
    address: order.address,
    note: order.note,
    subtotal: order.subtotal,
    deliveryFee: order.deliveryFee,
    discountTotal: order.discountTotal,
    grandTotal: order.grandTotal,
    paidAmount: order.paidAmount,
    items: order.items.map((item) => ({
      productTitle: item.productTitle,
      variantLabel: item.variantLabel,
      sku: item.sku,
      quantity: item.quantity,
      unitPriceBdt: item.unitPriceBdt,
      itemFulfillmentMode: item.itemFulfillmentMode,
      warrantyMonths: item.variant.warrantyMonths,
      inventoryUnits: item.inventoryUnits,
    })),
  });

  const isInline = request.nextUrl.searchParams.get("inline") === "1";
  const safeOrderFilePart = order.orderNumber.replace(/[^A-Za-z0-9_-]/g, "");
  const fileName = `Invoice-${safeOrderFilePart || "Order"}.pdf`;
  const disposition = isInline ? "inline" : "attachment";

  return new Response(Buffer.from(pdfBytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${disposition}; filename="${fileName}"`,
      "Cache-Control": "no-store",
    },
  });
}
