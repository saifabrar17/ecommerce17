import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { ensureAdminApi, handleApiError } from "@/lib/admin-api";
import { slugify } from "@/lib/admin-utils";

const categoryUpdateSchema = z.object({
  name: z.string().trim().min(1, "Category name is required").max(80).optional(),
  slug: z.string().trim().min(1).max(100).optional(),
  imageUrl: z
    .string()
    .trim()
    .url("Invalid image URL")
    .optional()
    .nullable()
    .or(z.literal("")),
  isActive: z.boolean().optional(),
  parentId: z.string().trim().optional().nullable(),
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
    const parsed = categoryUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid category data" },
        { status: 400 }
      );
    }

    const parentId =
      parsed.data.parentId === undefined
        ? undefined
        : parsed.data.parentId
          ? parsed.data.parentId
          : null;

    if (parentId === id) {
      return NextResponse.json(
        { error: "A category cannot be its own parent." },
        { status: 400 }
      );
    }

    const nextSlug =
      parsed.data.slug !== undefined
        ? slugify(parsed.data.slug)
        : undefined;

    if (nextSlug !== undefined && !nextSlug) {
      return NextResponse.json({ error: "Valid slug is required." }, { status: 400 });
    }

    const category = await db.category.update({
      where: { id },
      data: {
        ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
        ...(nextSlug !== undefined ? { slug: nextSlug } : {}),
        ...(parsed.data.imageUrl !== undefined
          ? { imageUrl: parsed.data.imageUrl ? parsed.data.imageUrl : null }
          : {}),
        ...(parsed.data.isActive !== undefined ? { isActive: parsed.data.isActive } : {}),
        ...(parentId !== undefined ? { parentId } : {}),
      },
      include: {
        parent: { select: { id: true, name: true } },
        specTemplates: {
          orderBy: [{ sortOrder: "asc" }, { group: "asc" }, { keyName: "asc" }],
        },
        _count: { select: { products: true, children: true, specTemplates: true } },
      },
    });

    return NextResponse.json({ category });
  } catch (error) {
    return handleApiError(error, "Failed to update category.");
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
    const counts = await db.category.findUnique({
      where: { id },
      select: {
        _count: { select: { products: true, children: true } },
      },
    });

    if (!counts) {
      return NextResponse.json({ error: "Category not found." }, { status: 404 });
    }

    if (counts._count.products > 0) {
      return NextResponse.json(
        { error: "Cannot delete a category that still has products." },
        { status: 400 }
      );
    }

    if (counts._count.children > 0) {
      return NextResponse.json(
        { error: "Reassign or delete child categories first." },
        { status: 400 }
      );
    }

    await db.category.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    return handleApiError(error, "Failed to delete category.");
  }
}
