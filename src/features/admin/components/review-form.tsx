"use client";

import { useEffect, useState } from "react";
import { InfoIcon, OctagonXIcon } from "lucide-react";
import { toast } from "sonner";
import { reviewRegistration } from "@/lib/actions/admin-registrations";
import { keepInputOnError } from "@/lib/keep-input";
import { memberRange } from "@/lib/format";
import { useFormAction } from "@/hooks/use-form-action";
import { useI18n } from "@/hooks/use-i18n";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import type { RegistrationStatus } from "@/types/registration";
import type { ReviewFormProps } from "@/types/admin";

export function ReviewForm({ registrationId, updatedAt, status, rejectionReason, memberCount, minMembers, maxMembers }: ReviewFormProps) {
  const [state, action, pending] = useFormAction(reviewRegistration);
  const canAccept = memberCount >= minMembers && memberCount <= maxMembers;
  const suggested = status === "under_review" && canAccept ? "accepted" : status;
  const [next, setNext] = useState<RegistrationStatus>(suggested);
  const [shownStatus, setShownStatus] = useState(status);
  const { t, fieldErrors } = useI18n();
  const errors = state.fieldErrors ?? {};
  // Another admin decided meanwhile: start again from the new status instead of keeping this page's old choice.
  if (shownStatus !== status) {
    setShownStatus(status);
    setNext(suggested);
  }
  const statusItems: { value: RegistrationStatus; label: string; disabled?: boolean }[] = [
    { value: "accepted", label: t("admin.detail.accept"), disabled: !canAccept && status !== "accepted" },
    { value: "rejected", label: t("admin.detail.reject") },
    { value: "under_review", label: t("admin.detail.backToReview") },
    { value: "pending_payment", label: t("admin.detail.backToPayment") },
  ];

  useEffect(() => {
    if (state.status === "success" && state.message) toast.success(t(state.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- toast once per action result
  }, [state]);

  return (
    <form action={action} onReset={keepInputOnError(state)}>
      <input type="hidden" name="registrationId" value={registrationId} />
      <input type="hidden" name="updatedAt" value={updatedAt} />
      <FieldGroup>
        <Field>
          <FieldLabel>{t("admin.detail.decision")}</FieldLabel>
          <Select
            name="status"
            items={statusItems}
            value={next}
            onValueChange={(value) => setNext(value as RegistrationStatus)}
          >
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {statusItems.map((item) => (
                <SelectItem key={item.value} value={item.value} disabled={item.disabled}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {!canAccept && status !== "accepted" && (
            <Alert>
              <InfoIcon />
              <AlertDescription>{t("admin.detail.cannotAccept", { count: memberCount, range: memberRange(minMembers, maxMembers) })}</AlertDescription>
            </Alert>
          )}
        </Field>
        {next === "rejected" && (
          <Field data-invalid={!!errors.rejectionReason}>
            <FieldLabel htmlFor="rejectionReason">{t("admin.detail.reason")}</FieldLabel>
            <Textarea
              key={rejectionReason}
              id="rejectionReason"
              name="rejectionReason"
              defaultValue={rejectionReason ?? ""}
              placeholder={t("admin.detail.reasonPlaceholder")}
              aria-invalid={!!errors.rejectionReason}
              required
            />
            <FieldDescription>{t("admin.detail.reasonHint")}</FieldDescription>
            <FieldError errors={fieldErrors(errors.rejectionReason)} />
          </Field>
        )}
        {state.status === "error" && state.message && (
          <Alert variant="destructive">
            <OctagonXIcon />
            <AlertDescription>{t(state.message)}</AlertDescription>
          </Alert>
        )}
        <Button type="submit" variant={next === "rejected" ? "destructive" : "default"} disabled={pending}>
          {pending && <Spinner />}
          {t("admin.detail.saveDecision")}
        </Button>
      </FieldGroup>
    </form>
  );
}
