import { CloudinaryMediaProvider } from "./cloudinary";
import type { MediaProvider, MediaProviderName } from "./types";

export * from "./types";

const cloudinaryProvider = new CloudinaryMediaProvider();

export function getMediaProvider(provider: MediaProviderName = "CLOUDINARY"): MediaProvider {
  switch (provider) {
    case "CLOUDINARY":
      return cloudinaryProvider;
    case "R2":
    case "S3":
      throw new Error(`Media provider "${provider}" is not configured yet.`);
  }
}

export const mediaProvider = getMediaProvider("CLOUDINARY");
