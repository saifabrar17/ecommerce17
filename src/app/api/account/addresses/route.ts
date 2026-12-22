import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { isValidBdPhone, normalizeBdPhone } from "@/lib/order-utils";

const addressSchema = z.object({
  label: z.string().trim().min(1, "Label is required (e.g. Home, Office)").max(40),
  recipientName: z.string().trim().min(2, "Recipient name is required").max(120),
  phone: z
    .string()
    .trim()
    .refine((val) => isValidBdPhone(val), {
      message: "Enter a valid Bangladesh phone number (01XXXXXXXXX).",
    }),
  division: z.string().trim().min(2, "Division is required").max(80),
  district: z.string().trim().min(2, "District is required").max(80),
  address: z.string().trim().min(5, "Full delivery address is required").max(400),
  isDefaultShipping: z.boolean().optional().default(false),
  isDefaultBilling: z.boolean().optional().default(false),
});

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const addresses = await db.customerAddress.findMany({
    where: { userId: session.user.id },
    orderBy: [
      { isDefaultShipping: "desc" },
      { isDefaultBilling: "desc" },
      { updatedAt: "desc" },
    ],
  });

  return NextResponse.json({ addresses });
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = addressSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid address data." },
        { status: 400 }
      );
    }

    const userId = session.user.id;
    const normalizedPhone = normalizeBdPhone(parsed.data.phone);

    const created = await db.$transaction(async (tx) => {
      const existingCount = await tx.customerAddress.count({
        where: { userId },
      });

      const isDefaultShipping =
        existingCount === 0 ? true : Boolean(parsed.data.isDefaultShipping);
      const isDefaultBilling =
        existingCount === 0 ? true : Boolean(parsed.data.isDefaultBilling);

      if (isDefaultShipping) {
        await tx.customerAddress.updateMany({
          where: { userId, isDefaultShipping: true },
          data: { isDefaultShipping: false },
        });
      }
      if (isDefaultBilling) {
        await tx.customerAddress.updateMany({
          where: { userId, isDefaultBilling: true },
          data: { isDefaultBilling: false },
        });
      }

      return tx.customerAddress.create({
        data: {
          userId,
          label: parsed.data.label,
          recipientName: parsed.data.recipientName,
          phone: normalizedPhone,
          division: parsed.data.division,
          district: parsed.data.district,
          address: parsed.data.address,
          isDefaultShipping,
          isDefaultBilling,
        },
      });
    });

    return NextResponse.json({ address: created }, { status: 201 });
  } catch (error) {
    console.error("Create customer address error:", error);
    return NextResponse.json(
      { error: "Unable to save address right now." },
      { status: 500 }
    );
  }
}
