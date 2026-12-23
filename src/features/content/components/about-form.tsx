"use client";

import { useEffect } from "react";
import { OctagonXIcon } from "lucide-react";
import { toast } from "sonner";
import { saveAboutContent } from "@/lib/actions/admin-content";
import { keepInputOnError } from "@/lib/keep-input";
import { useFormAction } from "@/hooks/use-form-action";
import { useI18n } from "@/hooks/use-i18n";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import type { AboutFormProps } from "@/types/content";

export function AboutForm({ content }: AboutFormProps) {
  const [state, action, pending] = useFormAction(saveAboutContent);
  const { t } = useI18n();

  useEffect(() => {
    if (state.status === "success" && state.message) toast.success(t(state.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- toast once per action result
  }, [state]);

  return (
    <form action={action} onReset={keepInputOnError(state)}>
      <input type="hidden" name="updatedAt" value={content.updated_at} />
      <FieldGroup>
        <div className="grid gap-6 md:grid-cols-2">
          <Field>
            <FieldLabel htmlFor="aboutBodyId">{t("admin.content.aboutBodyId")}</FieldLabel>
            <Textarea key={content.about_body_id} id="aboutBodyId" name="aboutBodyId" defaultValue={content.about_body_id} rows={8} />
            <FieldDescription>{t("admin.content.bodyHint")}</FieldDescription>
          </Field>
          <Field>
            <FieldLabel htmlFor="aboutBodyEn">{t("admin.content.aboutBodyEn")}</FieldLabel>
            <Textarea key={content.about_body_en} id="aboutBodyEn" name="aboutBodyEn" defaultValue={content.about_body_en} rows={8} />
            <FieldDescription>{t("admin.content.bodyHint")}</FieldDescription>
          </Field>
        </div>
        {state.status === "error" && state.message && (
          <Alert variant="destructive">
            <OctagonXIcon />
            <AlertDescription>{t(state.message)}</AlertDescription>
          </Alert>
        )}
        <Button type="submit" disabled={pending} className="sm:w-fit">
          {pending && <Spinner />}
          {t("common.save")}
        </Button>
      </FieldGroup>
    </form>
  );
}
