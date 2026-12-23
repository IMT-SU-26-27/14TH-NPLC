"use client";

import { updateTeamName } from "@/lib/actions/admin-registrations";
import { keepInputOnError } from "@/lib/keep-input";
import { useActionToast } from "@/hooks/use-action-toast";
import { useFormAction } from "@/hooks/use-form-action";
import { useI18n } from "@/hooks/use-i18n";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import type { TeamNameFormProps } from "@/types/admin";

export function TeamNameForm({ registrationId, teamName }: TeamNameFormProps) {
  const [state, action, pending] = useFormAction(updateTeamName);
  const { t, fieldErrors } = useI18n();
  const errors = state.fieldErrors ?? {};

  useActionToast(state);

  return (
    <form action={action} onReset={keepInputOnError(state)}>
      <input type="hidden" name="registrationId" value={registrationId} />
      <Field data-invalid={!!errors.teamName}>
        <FieldLabel htmlFor="teamName">{t("register.teamName")}</FieldLabel>
        <div className="flex gap-2">
          <Input key={teamName} id="teamName" name="teamName" defaultValue={teamName} maxLength={60} aria-invalid={!!errors.teamName} required />
          <Button type="submit" variant="outline" disabled={pending}>
            {pending && <Spinner />}
            {t("admin.detail.rename")}
          </Button>
        </div>
        <FieldError errors={fieldErrors(errors.teamName)} />
      </Field>
    </form>
  );
}
