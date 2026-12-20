import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { ensureAdminApi, handleApiError } from "@/lib/admin-api";

const campaignCreateSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(120),
  subtitle: z.string().trim().max(240).optional().nullable(),
  imageUrl: z.string().trim().url("Valid image URL is required"),
  ctaText: z.string().trim().max(60).optional().nullable(),
  ctaLink: z.string().trim().max(240).optional().nullable(),
  isActive: z.boolean().optional().default(true),
  sortOrder: z.coerce.number().int().min(0).max(9999).default(0),
  startsAt: z.string().optional().nullable(),
  endsAt: z.string().optional().nullable(),
});

export async function GET() {
  const { errorResponse } = await ensureAdminApi();
  if (errorResponse) return errorResponse;

  try {
    const campaigns = await db.campaignBanner.findMany({
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
    });
    return NextResponse.json({ campaigns });
  } catch (error) {
    return handleApiError(error, "Failed to load campaign banners.");
  }
}

export async function POST(request: Request) {
  const { errorResponse } = await ensureAdminApi();
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const parsed = campaignCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid campaign data" },
        { status: 400 }
      );
    }

    const startsAt = parsed.data.startsAt ? new Date(parsed.data.startsAt) : null;
    const endsAt = parsed.data.endsAt ? new Date(parsed.data.endsAt) : null;

    if (startsAt && Number.isNaN(startsAt.getTime())) {
      return NextResponse.json({ error: "Invalid start date." }, { status: 400 });
    }
    if (endsAt && Number.isNaN(endsAt.getTime())) {
      return NextResponse.json({ error: "Invalid end date." }, { status: 400 });
    }
    if (startsAt && endsAt && endsAt < startsAt) {
      return NextResponse.json(
        { error: "End date must be after start date." },
        { status: 400 }
      );
    }

    const campaign = await db.campaignBanner.create({
      data: {
        title: parsed.data.title,
        subtitle: parsed.data.subtitle ? parsed.data.subtitle : null,
        imageUrl: parsed.data.imageUrl,
        ctaText: parsed.data.ctaText ? parsed.data.ctaText : null,
        ctaLink: parsed.data.ctaLink ? parsed.data.ctaLink : null,
        isActive: parsed.data.isActive,
        sortOrder: parsed.data.sortOrder,
        startsAt,
        endsAt,
      },
    });

    return NextResponse.json({ campaign }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to create campaign banner.");
  }
}
