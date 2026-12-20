import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { ensureAdminApi, handleApiError } from "@/lib/admin-api";
import { slugify } from "@/lib/admin-utils";

const brandCreateSchema = z.object({
  name: z.string().trim().min(1, "Brand name is required").max(80),
  slug: z.string().trim().max(100).optional(),
  logoUrl: z.string().trim().url("Invalid logo URL").optional().or(z.literal("")),
});

export async function GET() {
  const { errorResponse } = await ensureAdminApi();
  if (errorResponse) return errorResponse;

  try {
    const brands = await db.brand.findMany({
      orderBy: { name: "asc" },
      include: {
        _count: { select: { products: true } },
      },
    });
    return NextResponse.json({ brands });
  } catch (error) {
    return handleApiError(error, "Failed to load brands.");
  }
}

export async function POST(request: Request) {
  const { errorResponse } = await ensureAdminApi();
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const parsed = brandCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid brand data" },
        { status: 400 }
      );
    }

    const slug = slugify(parsed.data.slug || parsed.data.name);
    if (!slug) {
      return NextResponse.json({ error: "Valid slug is required." }, { status: 400 });
    }

    const brand = await db.brand.create({
      data: {
        name: parsed.data.name,
        slug,
        logoUrl: parsed.data.logoUrl ? parsed.data.logoUrl : null,
      },
      include: {
        _count: { select: { products: true } },
      },
    });

    return NextResponse.json({ brand }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to create brand.");
  }
}
