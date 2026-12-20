export type MediaProviderName = "CLOUDINARY" | "R2" | "S3";

export type MediaResourceType = "IMAGE" | "VIDEO";

export interface MediaUploadInput {
  file: Buffer | string;
  folder?: string;
  resourceType?: MediaResourceType;
  publicId?: string;
}

export interface MediaUploadResult {
  url: string;
  publicId: string;
  provider: MediaProviderName;
  type: MediaResourceType;
  width?: number;
  height?: number;
  bytes?: number;
}

export interface MediaProvider {
  readonly name: MediaProviderName;
  upload(input: MediaUploadInput): Promise<MediaUploadResult>;
  delete(publicId: string, resourceType?: MediaResourceType): Promise<void>;
}
