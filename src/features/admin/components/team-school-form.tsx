"use client";

import { updateTeamSchool } from "@/lib/actions/admin-registrations";
import { keepInputOnError } from "@/lib/keep-input";
import { useActionToast } from "@/hooks/use-action-toast";
import { useFormAction } from "@/hooks/use-form-action";
import { useI18n } from "@/hooks/use-i18n";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import type { TeamSchoolFormProps } from "@/types/admin";

export function TeamSchoolForm({ registrationId, school }: TeamSchoolFormProps) {
  const [state, action, pending] = useFormAction(updateTeamSchool);
  const { t, fieldErrors } = useI18n();
  const errors = state.fieldErrors ?? {};

  useActionToast(state);

  return (
    <form action={action} onReset={keepInputOnError(state)}>
      <input type="hidden" name="registrationId" value={registrationId} />
      <Field data-invalid={!!errors.school}>
        <FieldLabel htmlFor="school">{t("register.school")}</FieldLabel>
        <div className="flex gap-2">
          <Input key={school} id="school" name="school" defaultValue={school ?? ""} maxLength={120} aria-invalid={!!errors.school} required />
          <Button type="submit" variant="outline" disabled={pending}>
            {pending && <Spinner />}
            {t("common.save")}
          </Button>
        </div>
        <FieldError errors={fieldErrors(errors.school)} />
      </Field>
    </form>
  );
}
