"use client";

import { useEffect, useRef, useState } from "react";
import { ImagePlusIcon } from "lucide-react";
import { toast } from "sonner";
import { confirmProblemImage, getProblemImageUploadSignature } from "@/lib/actions/admin-cp";
import { PROBLEM_IMAGE_MAX_BYTES } from "@/lib/upload-limits";
import { useCloudinaryUpload } from "@/hooks/use-cloudinary-upload";
import { useI18n } from "@/hooks/use-i18n";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import type { ProblemImageButtonProps } from "@/types/cp";

const ACCEPT = ["image/png", "image/jpeg", "image/webp"];

// Uploads an image straight to Cloudinary, has the server check it, then hands back the Markdown that embeds it.
export function ProblemImageButton({ onInsert }: ProblemImageButtonProps) {
  const { t } = useI18n();
  const input = useRef<HTMLInputElement>(null);
  const [checking, setChecking] = useState(false);
  const { upload, uploading, progress, error, errorParams } = useCloudinaryUpload({
    getSignature: getProblemImageUploadSignature,
    maxBytes: PROBLEM_IMAGE_MAX_BYTES,
    accept: ACCEPT,
  });
  const busy = uploading || checking;

  // The hook reports a refused file (type, size, connection) as a dictionary key.
  useEffect(() => {
    // The shared "file type" message also lists PDF, which images don't take.
    if (error) toast.error(t(error === "errors.fileType" ? "admin.cp.form.imageType" : error, errorParams));
  }, [error, errorParams, t]);

  async function handleFile(file: File | undefined) {
    if (input.current) input.current.value = "";
    if (!file) return;
    const uploaded = await upload(file);
    if (!uploaded) return;
    setChecking(true);
    const result = await confirmProblemImage({ publicId: uploaded.publicId }).catch(() => ({ ok: false as const, message: "errors.uploadConnection" }));
    setChecking(false);
    if (!result.ok) {
      toast.error(t(result.message));
      return;
    }
    onInsert(`![${t("admin.cp.form.imageAlt")}](${result.data.url})`);
    toast.success(t("admin.cp.form.imageInserted"));
  }

  return (
    <>
      <Input ref={input} type="file" accept={ACCEPT.join(",")} className="hidden" tabIndex={-1} aria-hidden onChange={(e) => handleFile(e.target.files?.[0])} />
      <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => input.current?.click()}>
        {busy ? <Spinner /> : <ImagePlusIcon />}
        {uploading ? t("payment.uploading", { progress }) : t("admin.cp.form.insertImage")}
      </Button>
    </>
  );
}
