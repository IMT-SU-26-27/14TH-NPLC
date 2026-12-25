"use client";

import { useEffect, useRef, useState } from "react";
import { FileTextIcon, FileUpIcon, XIcon } from "lucide-react";
import { toast } from "sonner";
import { getTestCaseUploadSignature } from "@/lib/actions/admin-cp";
import { TEST_CASE_FILE_MAX_BYTES, TEST_CASE_INLINE_MAX_CHARS } from "@/lib/upload-limits";
import { INTL_LOCALE } from "@/lib/i18n/config";
import { useCloudinaryUpload } from "@/hooks/use-cloudinary-upload";
import { useI18n } from "@/hooks/use-i18n";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Item, ItemActions, ItemContent, ItemDescription, ItemMedia, ItemTitle } from "@/components/ui/item";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import type { TestCaseValueFieldProps } from "@/types/cp";

const ACCEPT = ["text/plain"];

// One test case value (input or expected output): typed in, loaded from a small .txt, or, for a large one, uploaded to
// Cloudinary and shown as a file card. A saved value too large for the form shows its length and is kept as it is.
export function TestCaseValueField({ id, label, value, file, keptChars, required, onText, onFile, onClear }: TestCaseValueFieldProps) {
  const { t, lang } = useI18n();
  const input = useRef<HTMLInputElement>(null);
  const [reading, setReading] = useState(false);
  const { upload, uploading, progress, error, errorParams } = useCloudinaryUpload({
    getSignature: getTestCaseUploadSignature,
    maxBytes: TEST_CASE_FILE_MAX_BYTES,
    accept: ACCEPT,
  });
  const busy = uploading || reading;
  const count = (n: number) => new Intl.NumberFormat(INTL_LOCALE[lang]).format(n);

  useEffect(() => {
    if (error) toast.error(t(error === "errors.fileType" ? "admin.cp.form.testFileType" : error, errorParams));
  }, [error, errorParams, t]);

  async function handleFile(picked: File | undefined) {
    if (input.current) input.current.value = "";
    if (!picked) return;
    // A small file goes straight into the text box; only a large one needs the upload.
    if (picked.size <= TEST_CASE_INLINE_MAX_CHARS) {
      setReading(true);
      onText(await picked.text());
      setReading(false);
      return;
    }
    const uploaded = await upload(picked);
    if (uploaded) onFile({ publicId: uploaded.publicId, name: picked.name, bytes: uploaded.bytes });
  }

  const big = file ?? (keptChars !== undefined ? { name: t("admin.cp.form.testKept"), bytes: keptChars } : undefined);

  return (
    <Field data-uploading={busy || undefined}>
      <div className="flex items-center justify-between gap-2">
        <FieldLabel htmlFor={id}>{label}</FieldLabel>
        <Input ref={input} type="file" accept=".txt,text/plain" className="hidden" tabIndex={-1} aria-hidden onChange={(e) => handleFile(e.target.files?.[0])} />
        <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={() => input.current?.click()}>
          {busy ? <Spinner /> : <FileUpIcon />}
          {uploading ? t("payment.uploading", { progress }) : t("admin.cp.form.loadTxt")}
        </Button>
      </div>
      {big ? (
        <Item variant="outline" size="sm" id={id}>
          <ItemMedia variant="icon">
            <FileTextIcon />
          </ItemMedia>
          <ItemContent>
            <ItemTitle className="break-all">{big.name}</ItemTitle>
            <ItemDescription>{t("admin.cp.form.testChars", { n: count(big.bytes) })}</ItemDescription>
          </ItemContent>
          <ItemActions>
            <Button type="button" variant="ghost" size="icon-sm" aria-label={t("admin.cp.form.testClear")} onClick={onClear}>
              <XIcon />
            </Button>
          </ItemActions>
        </Item>
      ) : (
        <Textarea id={id} value={value} onChange={(e) => onText(e.target.value)} rows={4} className="min-h-24 font-mono text-xs" required={required} />
      )}
    </Field>
  );
}
