"use client";

import { useState } from "react";
import type { CloudinaryUploadResult, UseCloudinaryUploadOptions } from "@/types/cloudinary";

// Uploads one file straight to Cloudinary with a server-issued signature, reporting progress.
// `error` is a dictionary key; `errorParams` fills its placeholders.
export function useCloudinaryUpload({ getSignature, maxBytes, accept }: UseCloudinaryUploadOptions) {
  const [progress, setProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorParams, setErrorParams] = useState<Record<string, number>>();

  async function upload(file: File): Promise<CloudinaryUploadResult | null> {
    setError(null);
    if (!accept.includes(file.type)) {
      setError("errors.fileType");
      return null;
    }
    if (file.size > maxBytes) {
      setErrorParams({ size: Math.round(maxBytes / 1024 / 1024) });
      setError("errors.fileTooLarge");
      return null;
    }

    setUploading(true);
    setProgress(0);
    try {
      const signed = await getSignature();
      if (!signed.ok) {
        setError(signed.message);
        return null;
      }
      const s = signed.data;
      const body = new FormData();
      body.append("file", file);
      body.append("api_key", s.apiKey);
      body.append("timestamp", String(s.timestamp));
      body.append("signature", s.signature);
      body.append("folder", s.folder);
      body.append("type", s.type);
      if (s.allowedFormats) body.append("allowed_formats", s.allowedFormats);
      body.append("use_asset_folder_as_public_id_prefix", String(s.useAssetFolderAsPublicIdPrefix));

      return await new Promise<CloudinaryUploadResult | null>((resolve) => {
        const xhr = new XMLHttpRequest();
        xhr.open("POST", `https://api.cloudinary.com/v1_1/${s.cloudName}/${s.resourceType}/upload`);
        xhr.upload.onprogress = (e) => {
          if (e.lengthComputable) setProgress(Math.round((e.loaded / e.total) * 100));
        };
        xhr.onload = () => {
          let res;
          try {
            res = JSON.parse(xhr.responseText || "{}");
          } catch {
            // A gateway's HTML error page. Thrown here, it would leave the upload spinning for good.
            res = {};
          }
          if (xhr.status >= 200 && xhr.status < 300 && res.public_id) {
            resolve({ publicId: res.public_id, format: res.format, bytes: res.bytes });
          } else {
            setError(res.error?.message ?? "errors.uploadFailed");
            resolve(null);
          }
        };
        xhr.onerror = () => {
          setError("errors.uploadConnection");
          resolve(null);
        };
        xhr.send(body);
      });
    } catch {
      setError("errors.uploadConnection");
      return null;
    } finally {
      setUploading(false);
    }
  }

  return { upload, uploading, progress, error, errorParams };
}
