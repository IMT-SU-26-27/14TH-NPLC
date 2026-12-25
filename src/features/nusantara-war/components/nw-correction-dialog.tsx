"use client";

import { useEffect } from "react";
import { requestNwCorrection } from "@/lib/actions/nusantara-war";
import { keepInputOnError } from "@/lib/keep-input";
import { useDialogFormAction } from "@/hooks/use-dialog-form-action";
import { useI18n } from "@/hooks/use-i18n";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { NwSelectField } from "@/features/nusantara-war/components/nw-select-field";
import type { NwCorrectionDialogProps } from "@/types/nusantara-war";

const OUTCOMES = ["win", "lose", "surrender"] as const;

// A saved result only changes after an admin agrees, because the team's money moves with it.
export function NwCorrectionDialog({ result, onChanged }: NwCorrectionDialogProps) {
  const { t, fieldErrors } = useI18n();
  const { open, setOpen, state, action, pending } = useDialogFormAction(requestNwCorrection);
  const errors = state.fieldErrors ?? {};
  const outcomes = OUTCOMES.filter((o) => o !== result.outcome).map((value) => ({ value, label: t(`nw.outcome.${value}`) }));

  useEffect(() => {
    if (state.status === "success") onChanged();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per action result
  }, [state]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="outline" size="sm" />}>{t("nw.post.correct")}</DialogTrigger>
      <DialogContent>
        <form action={action} onReset={keepInputOnError(state)} className="space-y-6">
          <DialogHeader>
            <DialogTitle>{t("nw.post.correctTitle", { code: result.code })}</DialogTitle>
            <DialogDescription>{t("nw.post.correctLead", { outcome: t(`nw.outcome.${result.outcome}`) })}</DialogDescription>
          </DialogHeader>
          <input type="hidden" name="resultId" value={result.id} />
          <FieldGroup>
            <NwSelectField name="outcome" label={t("nw.post.correctTo")} items={outcomes} defaultValue={outcomes[0].value} />
            <Field data-invalid={!!errors.reason}>
              <FieldLabel htmlFor={`reason-${result.id}`}>{t("nw.post.reason")}</FieldLabel>
              <Textarea id={`reason-${result.id}`} name="reason" rows={3} maxLength={300} aria-invalid={!!errors.reason} required />
              <FieldError errors={fieldErrors(errors.reason)} />
            </Field>
            {state.status === "error" && state.message && !state.fieldErrors && (
              <Alert variant="destructive">
                <AlertDescription>{t(state.message, state.params)}</AlertDescription>
              </Alert>
            )}
          </FieldGroup>
          <DialogFooter>
            <Button type="submit" disabled={pending}>
              {pending && <Spinner />}
              {t("nw.post.sendCorrection")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
