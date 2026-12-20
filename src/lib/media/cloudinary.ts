import { v2 as cloudinary } from "cloudinary";
import type {
  MediaProvider,
  MediaResourceType,
  MediaUploadInput,
  MediaUploadResult,
} from "./types";

function ensureCloudinaryConfigured() {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;

  if (!cloudName || !apiKey || !apiSecret) {
    throw new Error(
      "Cloudinary credentials missing. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET."
    );
  }

  cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret,
    secure: true,
  });
}

export class CloudinaryMediaProvider implements MediaProvider {
  readonly name = "CLOUDINARY" as const;

  async upload(input: MediaUploadInput): Promise<MediaUploadResult> {
    ensureCloudinaryConfigured();

    const resourceType = input.resourceType === "VIDEO" ? "video" : "image";
    const folder = input.folder ?? "buynify/products";

    if (typeof input.file === "string") {
      const result = await cloudinary.uploader.upload(input.file, {
        folder,
        resource_type: resourceType,
        public_id: input.publicId,
      });

      return {
        url: result.secure_url,
        publicId: result.public_id,
        provider: this.name,
        type: input.resourceType ?? "IMAGE",
        width: result.width,
        height: result.height,
        bytes: result.bytes,
      };
    }

    const buffer = input.file;
    const result = await new Promise<{
      secure_url: string;
      public_id: string;
      width?: number;
      height?: number;
      bytes?: number;
    }>((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder,
          resource_type: resourceType,
          public_id: input.publicId,
        },
        (error, res) => {
          if (error || !res) {
            reject(error ?? new Error("Cloudinary upload failed"));
            return;
          }
          resolve(res);
        }
      );
      stream.end(buffer);
    });

    return {
      url: result.secure_url,
      publicId: result.public_id,
      provider: this.name,
      type: input.resourceType ?? "IMAGE",
      width: result.width,
      height: result.height,
      bytes: result.bytes,
    };
  }

  async delete(publicId: string, resourceType: MediaResourceType = "IMAGE"): Promise<void> {
    ensureCloudinaryConfigured();

    await cloudinary.uploader.destroy(publicId, {
      resource_type: resourceType === "VIDEO" ? "video" : "image",
    });
  }
}
