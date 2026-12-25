"use client";

import { useRef, useState } from "react";
import { saveNwNews } from "@/lib/actions/admin-nusantara-war";
import { keepInputOnError } from "@/lib/keep-input";
import { useActionToast } from "@/hooks/use-action-toast";
import { useFormAction } from "@/hooks/use-form-action";
import { useI18n } from "@/hooks/use-i18n";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { ProblemImageButton } from "@/components/shared/problem-image-button";
import { NwInputField } from "@/features/nusantara-war/components/nw-input-field";
import type { FormState } from "@/types";
import type { NwNewsFormProps } from "@/types/nusantara-war";

export function NwNewsForm({ round, news }: NwNewsFormProps) {
  const { t, fieldErrors } = useI18n();
  const [loaded, setLoaded] = useState({ news, savedBy: null as FormState | null });
  const [state, action, pending] = useFormAction(saveNwNews.bind(null, loaded.news?.updated_at ?? null));
  const body = useRef<HTMLTextAreaElement>(null);
  const errors = state.fieldErrors ?? {};
  useActionToast(state, { successOnly: true });

  // Only this form's own save loads the news again: another admin's save must not wipe what is being typed here.
  if (state.status === "success" && state !== loaded.savedBy && news?.updated_at !== loaded.news?.updated_at) setLoaded({ news, savedBy: state });

  return (
    <form key={loaded.news?.updated_at ?? ""} action={action} onReset={keepInputOnError(state)}>
      <input type="hidden" name="round" value={round} />
      <FieldSet>
        <FieldLegend>{t("nw.news.ofRound", { round })}</FieldLegend>
        <FieldGroup>
          <NwInputField
            name="title"
            id={`news-title-${round}`}
            maxLength={120}
            defaultValue={loaded.news?.title}
            label={t("nw.admin.news.titleLabel")}
            hint={t("nw.admin.news.titleHint")}
            errors={errors}
          />
          <Field data-invalid={!!errors.body}>
            <div className="flex items-end justify-between gap-2">
              <FieldLabel htmlFor={`news-body-${round}`}>{t("nw.admin.news.body")}</FieldLabel>
              <ProblemImageButton
                onInsert={(markdown) => {
                  const field = body.current;
                  if (field) field.setRangeText(`\n\n${markdown}\n\n`, field.selectionEnd, field.selectionEnd, "end");
                }}
              />
            </div>
            <Textarea ref={body} id={`news-body-${round}`} name="body" rows={6} maxLength={4000} defaultValue={loaded.news?.body} aria-invalid={!!errors.body} />
            <FieldDescription>{t("nw.admin.news.bodyHint")}</FieldDescription>
            <FieldError errors={fieldErrors(errors.body)} />
          </Field>
          {state.status === "error" && state.message && !state.fieldErrors && (
            <Alert variant="destructive">
              <AlertDescription>{t(state.message, state.params)}</AlertDescription>
            </Alert>
          )}
          <Button type="submit" variant="outline" className="sm:w-fit" disabled={pending}>
            {pending && <Spinner />}
            {t("nw.admin.news.save", { round })}
          </Button>
        </FieldGroup>
      </FieldSet>
    </form>
  );
}
