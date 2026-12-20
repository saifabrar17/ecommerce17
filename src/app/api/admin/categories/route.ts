import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { ensureAdminApi, handleApiError } from "@/lib/admin-api";
import { slugify } from "@/lib/admin-utils";

const categoryCreateSchema = z.object({
  name: z.string().trim().min(1, "Category name is required").max(80),
  slug: z.string().trim().max(100).optional(),
  imageUrl: z.string().trim().url("Invalid image URL").optional().or(z.literal("")),
  isActive: z.boolean().optional().default(true),
  parentId: z.string().trim().optional().nullable(),
});

export async function GET() {
  const { errorResponse } = await ensureAdminApi();
  if (errorResponse) return errorResponse;

  try {
    const categories = await db.category.findMany({
      orderBy: [{ name: "asc" }],
      include: {
        parent: { select: { id: true, name: true } },
        specTemplates: {
          orderBy: [{ sortOrder: "asc" }, { group: "asc" }, { keyName: "asc" }],
        },
        _count: {
          select: { products: true, children: true, specTemplates: true },
        },
      },
    });

    return NextResponse.json({ categories });
  } catch (error) {
    return handleApiError(error, "Failed to load categories.");
  }
}

export async function POST(request: Request) {
  const { errorResponse } = await ensureAdminApi();
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const parsed = categoryCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid category data" },
        { status: 400 }
      );
    }

    const slug = slugify(parsed.data.slug || parsed.data.name);
    if (!slug) {
      return NextResponse.json({ error: "Valid slug is required." }, { status: 400 });
    }

    const parentId = parsed.data.parentId ? parsed.data.parentId : null;
    if (parentId) {
      const parent = await db.category.findUnique({
        where: { id: parentId },
        select: { id: true },
      });
      if (!parent) {
        return NextResponse.json({ error: "Parent category not found." }, { status: 400 });
      }
    }

    const category = await db.category.create({
      data: {
        name: parsed.data.name,
        slug,
        imageUrl: parsed.data.imageUrl ? parsed.data.imageUrl : null,
        isActive: parsed.data.isActive,
        parentId,
      },
      include: {
        parent: { select: { id: true, name: true } },
        specTemplates: true,
        _count: { select: { products: true, children: true, specTemplates: true } },
      },
    });

    return NextResponse.json({ category }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to create category.");
  }
}
