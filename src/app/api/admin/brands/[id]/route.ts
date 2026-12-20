import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { ensureAdminApi, handleApiError } from "@/lib/admin-api";
import { slugify } from "@/lib/admin-utils";

const brandUpdateSchema = z.object({
  name: z.string().trim().min(1, "Brand name is required").max(80).optional(),
  slug: z.string().trim().min(1).max(100).optional(),
  logoUrl: z
    .string()
    .trim()
    .url("Invalid logo URL")
    .optional()
    .nullable()
    .or(z.literal("")),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { errorResponse } = await ensureAdminApi();
  if (errorResponse) return errorResponse;

  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = brandUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid brand data" },
        { status: 400 }
      );
    }

    const nextSlug =
      parsed.data.slug !== undefined ? slugify(parsed.data.slug) : undefined;
    if (nextSlug !== undefined && !nextSlug) {
      return NextResponse.json({ error: "Valid slug is required." }, { status: 400 });
    }

    const brand = await db.brand.update({
      where: { id },
      data: {
        ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
        ...(nextSlug !== undefined ? { slug: nextSlug } : {}),
        ...(parsed.data.logoUrl !== undefined
          ? { logoUrl: parsed.data.logoUrl ? parsed.data.logoUrl : null }
          : {}),
      },
      include: {
        _count: { select: { products: true } },
      },
    });

    return NextResponse.json({ brand });
  } catch (error) {
    return handleApiError(error, "Failed to update brand.");
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { errorResponse } = await ensureAdminApi();
  if (errorResponse) return errorResponse;

  try {
    const { id } = await context.params;
    const brand = await db.brand.findUnique({
      where: { id },
      select: { _count: { select: { products: true } } },
    });

    if (!brand) {
      return NextResponse.json({ error: "Brand not found." }, { status: 404 });
    }

    if (brand._count.products > 0) {
      return NextResponse.json(
        { error: "Cannot delete a brand that still has products." },
        { status: 400 }
      );
    }

    await db.brand.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    return handleApiError(error, "Failed to delete brand.");
  }
}
