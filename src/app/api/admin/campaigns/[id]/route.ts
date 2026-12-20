import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { ensureAdminApi, handleApiError } from "@/lib/admin-api";

const campaignUpdateSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(120).optional(),
  subtitle: z.string().trim().max(240).optional().nullable(),
  imageUrl: z.string().trim().url("Valid image URL is required").optional(),
  ctaText: z.string().trim().max(60).optional().nullable(),
  ctaLink: z.string().trim().max(240).optional().nullable(),
  isActive: z.boolean().optional(),
  sortOrder: z.coerce.number().int().min(0).max(9999).optional(),
  startsAt: z.string().optional().nullable(),
  endsAt: z.string().optional().nullable(),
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
    const parsed = campaignUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid campaign data" },
        { status: 400 }
      );
    }

    const startsAt =
      parsed.data.startsAt === undefined
        ? undefined
        : parsed.data.startsAt
          ? new Date(parsed.data.startsAt)
          : null;
    const endsAt =
      parsed.data.endsAt === undefined
        ? undefined
        : parsed.data.endsAt
          ? new Date(parsed.data.endsAt)
          : null;

    if (startsAt && Number.isNaN(startsAt.getTime())) {
      return NextResponse.json({ error: "Invalid start date." }, { status: 400 });
    }
    if (endsAt && Number.isNaN(endsAt.getTime())) {
      return NextResponse.json({ error: "Invalid end date." }, { status: 400 });
    }

    const campaign = await db.campaignBanner.update({
      where: { id },
      data: {
        ...(parsed.data.title !== undefined ? { title: parsed.data.title } : {}),
        ...(parsed.data.subtitle !== undefined
          ? { subtitle: parsed.data.subtitle ? parsed.data.subtitle : null }
          : {}),
        ...(parsed.data.imageUrl !== undefined ? { imageUrl: parsed.data.imageUrl } : {}),
        ...(parsed.data.ctaText !== undefined
          ? { ctaText: parsed.data.ctaText ? parsed.data.ctaText : null }
          : {}),
        ...(parsed.data.ctaLink !== undefined
          ? { ctaLink: parsed.data.ctaLink ? parsed.data.ctaLink : null }
          : {}),
        ...(parsed.data.isActive !== undefined ? { isActive: parsed.data.isActive } : {}),
        ...(parsed.data.sortOrder !== undefined
          ? { sortOrder: parsed.data.sortOrder }
          : {}),
        ...(startsAt !== undefined ? { startsAt } : {}),
        ...(endsAt !== undefined ? { endsAt } : {}),
      },
    });

    return NextResponse.json({ campaign });
  } catch (error) {
    return handleApiError(error, "Failed to update campaign banner.");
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
    await db.campaignBanner.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    return handleApiError(error, "Failed to delete campaign banner.");
  }
}
