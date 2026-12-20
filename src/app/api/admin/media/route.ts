import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { ensureAdminApi, handleApiError } from "@/lib/admin-api";
import { mediaProvider, type MediaResourceType } from "@/lib/media";

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const MAX_VIDEO_BYTES = 50 * 1024 * 1024;

export async function POST(request: Request) {
  const { errorResponse } = await ensureAdminApi();
  if (errorResponse) return errorResponse;

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    const folderRaw = formData.get("folder");
    const resourceTypeRaw = formData.get("resourceType");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No file provided." }, { status: 400 });
    }

    const isVideo =
      resourceTypeRaw === "VIDEO" || file.type.startsWith("video/");
    const isImage =
      resourceTypeRaw === "IMAGE" || file.type.startsWith("image/");

    if (!isVideo && !isImage) {
      return NextResponse.json(
        { error: "Only image and video files are supported." },
        { status: 400 }
      );
    }

    const resourceType: MediaResourceType = isVideo ? "VIDEO" : "IMAGE";
    const maxBytes = isVideo ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES;

    if (file.size > maxBytes) {
      return NextResponse.json(
        {
          error: `File too large. Max size is ${isVideo ? "50MB" : "10MB"}.`,
        },
        { status: 400 }
      );
    }

    const folder =
      typeof folderRaw === "string" && folderRaw.trim()
        ? folderRaw.trim()
        : "buynify/products";

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const result = await mediaProvider.upload({
      file: buffer,
      folder,
      resourceType,
    });

    return NextResponse.json({ media: result }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to upload media to Cloudinary.");
  }
}

const deleteSchema = z.object({
  publicId: z.string().trim().min(1),
  resourceType: z.enum(["IMAGE", "VIDEO"]).default("IMAGE"),
  mediaId: z.string().trim().optional(),
});

export async function DELETE(request: Request) {
  const { errorResponse } = await ensureAdminApi();
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const parsed = deleteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid delete payload" },
        { status: 400 }
      );
    }

    await mediaProvider.delete(parsed.data.publicId, parsed.data.resourceType);

    if (parsed.data.mediaId) {
      await db.productMedia.deleteMany({
        where: { id: parsed.data.mediaId },
      });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    return handleApiError(error, "Failed to delete media.");
  }
}
