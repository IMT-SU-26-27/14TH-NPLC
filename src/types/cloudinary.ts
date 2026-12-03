import type { ActionResult } from "@/types";

export type CloudinaryDeliveryType = "upload" | "authenticated";
// "raw" = any other file (test case .txt), uploaded to /raw/upload.
export type CloudinaryResourceType = "image" | "raw";

export type CloudinaryUploadSignature = {
  cloudName: string;
  apiKey: string;
  timestamp: number;
  signature: string;
  folder: string;
  type: CloudinaryDeliveryType;
  // Empty for raw files: Cloudinary checks formats on images only.
  allowedFormats: string;
  resourceType: CloudinaryResourceType;
  // Signed too: puts the folder in front of the public_id on dynamic-folder accounts (see signUpload).
  useAssetFolderAsPublicIdPrefix: true;
};

export type UploadRules = {
  maxBytes: number;
  formats: readonly string[];
};

// The server's verdict on an uploaded file, read back from Cloudinary.
export type UploadCheck = { ok: true; format: string; bytes: number } | { ok: false; reason: "missing" | "tooLarge" | "format" };

export type CloudinaryUploadResult = {
  publicId: string;
  format: string;
  bytes: number;
};

// A test case .txt read back from Cloudinary on the server.
export type TestCaseFileRead = { ok: true; text: string } | { ok: false; reason: "missing" | "tooLarge" };

export type GetUploadSignature = () => Promise<ActionResult<CloudinaryUploadSignature>>;

export type UseCloudinaryUploadOptions = {
  getSignature: GetUploadSignature;
  maxBytes: number;
  accept: string[];
};
