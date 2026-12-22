import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { isValidBdPhone, normalizeBdPhone } from "@/lib/order-utils";

const updateAddressSchema = z.object({
  label: z.string().trim().min(1, "Label is required").max(40).optional(),
  recipientName: z.string().trim().min(2, "Recipient name is required").max(120).optional(),
  phone: z
    .string()
    .trim()
    .refine((val) => isValidBdPhone(val), {
      message: "Enter a valid Bangladesh phone number (01XXXXXXXXX).",
    })
    .optional(),
  division: z.string().trim().min(2, "Division is required").max(80).optional(),
  district: z.string().trim().min(2, "District is required").max(80).optional(),
  address: z.string().trim().min(5, "Full delivery address is required").max(400).optional(),
  isDefaultShipping: z.boolean().optional(),
  isDefaultBilling: z.boolean().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const userId = session.user.id;

  try {
    const existing = await db.customerAddress.findFirst({
      where: { id, userId },
    });
    if (!existing) {
      return NextResponse.json({ error: "Address not found." }, { status: 404 });
    }

    const body = await request.json();
    const parsed = updateAddressSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid address data." },
        { status: 400 }
      );
    }

    const updated = await db.$transaction(async (tx) => {
      if (parsed.data.isDefaultShipping === true) {
        await tx.customerAddress.updateMany({
          where: { userId, isDefaultShipping: true, NOT: { id } },
          data: { isDefaultShipping: false },
        });
      }
      if (parsed.data.isDefaultBilling === true) {
        await tx.customerAddress.updateMany({
          where: { userId, isDefaultBilling: true, NOT: { id } },
          data: { isDefaultBilling: false },
        });
      }

      return tx.customerAddress.update({
        where: { id },
        data: {
          label: parsed.data.label ?? existing.label,
          recipientName: parsed.data.recipientName ?? existing.recipientName,
          phone: parsed.data.phone
            ? normalizeBdPhone(parsed.data.phone)
            : existing.phone,
          division: parsed.data.division ?? existing.division,
          district: parsed.data.district ?? existing.district,
          address: parsed.data.address ?? existing.address,
          isDefaultShipping:
            parsed.data.isDefaultShipping ?? existing.isDefaultShipping,
          isDefaultBilling:
            parsed.data.isDefaultBilling ?? existing.isDefaultBilling,
        },
      });
    });

    return NextResponse.json({ address: updated });
  } catch (error) {
    console.error("Update customer address error:", error);
    return NextResponse.json(
      { error: "Unable to update address right now." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const userId = session.user.id;

  try {
    const existing = await db.customerAddress.findFirst({
      where: { id, userId },
    });
    if (!existing) {
      return NextResponse.json({ error: "Address not found." }, { status: 404 });
    }

    await db.$transaction(async (tx) => {
      await tx.customerAddress.delete({ where: { id } });

      if (existing.isDefaultShipping || existing.isDefaultBilling) {
        const nextFallback = await tx.customerAddress.findFirst({
          where: { userId },
          orderBy: { updatedAt: "desc" },
        });
        if (nextFallback) {
          await tx.customerAddress.update({
            where: { id: nextFallback.id },
            data: {
              ...(existing.isDefaultShipping ? { isDefaultShipping: true } : {}),
              ...(existing.isDefaultBilling ? { isDefaultBilling: true } : {}),
            },
          });
        }
      }
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Delete customer address error:", error);
    return NextResponse.json(
      { error: "Unable to delete address right now." },
      { status: 500 }
    );
  }
}
