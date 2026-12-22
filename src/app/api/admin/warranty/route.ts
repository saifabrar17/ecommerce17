import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { ensureAdminApi, handleApiError } from "@/lib/admin-api";
import { getWarrantyRemainingDays, normalizeBdPhone } from "@/lib/order-utils";

const createClaimSchema = z.object({
  inventoryUnitId: z.string().trim().min(1).optional().nullable(),
  orderItemId: z.string().trim().min(1).optional().nullable(),
  issueDescription: z.string().trim().min(5, "Describe the issue").max(1000),
});

export async function GET(request: Request) {
  const { errorResponse } = await ensureAdminApi();
  if (errorResponse) return errorResponse;

  try {
    const { searchParams } = new URL(request.url);
    const q = searchParams.get("q")?.trim() ?? "";

    const claims = await db.warrantyClaim.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        inventoryUnit: {
          select: {
            id: true,
            imeiOrSerial: true,
            warrantyStartsAt: true,
            warrantyEndsAt: true,
          },
        },
        replacementUnit: {
          select: { id: true, imeiOrSerial: true },
        },
        orderItem: {
          select: {
            id: true,
            productTitle: true,
            variantLabel: true,
            order: {
              select: {
                orderNumber: true,
                customerName: true,
                customerPhone: true,
              },
            },
          },
        },
      },
    });

    let lookupUnits: Array<{
      id: string;
      imeiOrSerial: string;
      status: string;
      warrantyStartsAt: string | null;
      warrantyEndsAt: string | null;
      isActive: boolean;
      remainingDays: number | null;
      productTitle: string;
      variantLabel: string;
      orderNumber: string | null;
      customerName: string | null;
      customerPhone: string | null;
      orderItemId: string | null;
    }> = [];

    if (q) {
      const normalizedPhone = normalizeBdPhone(q);
      const units = await db.inventoryUnit.findMany({
        where: {
          OR: [
            { imeiOrSerial: { contains: q, mode: "insensitive" } },
            { orderItem: { order: { orderNumber: { contains: q, mode: "insensitive" } } } },
            { orderItem: { order: { customerPhone: { contains: normalizedPhone } } } },
          ],
        },
        include: {
          variant: {
            select: {
              label: true,
              product: { select: { name: true } },
            },
          },
          orderItem: {
            select: {
              id: true,
              productTitle: true,
              variantLabel: true,
              order: {
                select: {
                  orderNumber: true,
                  customerName: true,
                  customerPhone: true,
                },
              },
            },
          },
        },
        take: 30,
      });

      lookupUnits = units.map((u) => {
        const remainingDays = getWarrantyRemainingDays(u.warrantyEndsAt);
        return {
          id: u.id,
          imeiOrSerial: u.imeiOrSerial,
          status: u.status,
          warrantyStartsAt: u.warrantyStartsAt?.toISOString() ?? null,
          warrantyEndsAt: u.warrantyEndsAt?.toISOString() ?? null,
          isActive: remainingDays !== null && remainingDays > 0,
          remainingDays,
          productTitle: u.orderItem?.productTitle ?? u.variant.product.name,
          variantLabel: u.orderItem?.variantLabel ?? u.variant.label,
          orderNumber: u.orderItem?.order.orderNumber ?? null,
          customerName: u.orderItem?.order.customerName ?? null,
          customerPhone: u.orderItem?.order.customerPhone ?? null,
          orderItemId: u.orderItem?.id ?? null,
        };
      });
    }

    return NextResponse.json({ claims, lookupUnits });
  } catch (error) {
    return handleApiError(error, "Failed to load warranty records.");
  }
}

export async function POST(request: Request) {
  const { errorResponse } = await ensureAdminApi();
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const parsed = createClaimSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid warranty claim." },
        { status: 400 }
      );
    }

    if (!parsed.data.inventoryUnitId && !parsed.data.orderItemId) {
      return NextResponse.json(
        { error: "Link either an IMEI/Serial unit or an order item." },
        { status: 400 }
      );
    }

    const claim = await db.warrantyClaim.create({
      data: {
        inventoryUnitId: parsed.data.inventoryUnitId || null,
        orderItemId: parsed.data.orderItemId || null,
        issueDescription: parsed.data.issueDescription,
        claimStatus: "OPEN",
      },
    });

    return NextResponse.json({ claim }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to create warranty claim.");
  }
}
