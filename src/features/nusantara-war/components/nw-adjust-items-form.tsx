"use client";

import { adjustNwItems } from "@/lib/actions/admin-nusantara-war";
import { keepInputOnError } from "@/lib/keep-input";
import { useActionToast } from "@/hooks/use-action-toast";
import { useI18n } from "@/hooks/use-i18n";
import { useKeyedFormAction } from "@/hooks/use-keyed-form-action";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { FieldGroup, FieldSet } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { NwInputField } from "@/features/nusantara-war/components/nw-input-field";
import { NwSelectField } from "@/features/nusantara-war/components/nw-select-field";
import type { NwAdjustItemsFormProps } from "@/types/nusantara-war";

// Money is corrected with an event ("cash_adjust"); this is the same for items.
export function NwAdjustItemsForm({ teams, items }: NwAdjustItemsFormProps) {
  const { t } = useI18n();
  const [state, action, pending] = useKeyedFormAction(adjustNwItems);
  const errors = state.fieldErrors ?? {};
  useActionToast(state, { successOnly: true });

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("nw.admin.adjust.title")}</CardTitle>
        <CardDescription>{t("nw.admin.adjust.lead")}</CardDescription>
      </CardHeader>
      <form action={action} onReset={keepInputOnError(state)}>
        <CardContent>
          {/* The fields empty after the save: a word typed meanwhile would vanish. */}
          <FieldSet disabled={pending}>
            <FieldGroup>
              <div className="grid items-start gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <NwSelectField name="registrationId" label={t("nw.admin.teams.team")} items={teams} defaultValue={teams[0]?.value} />
                <NwSelectField name="itemId" label={t("nw.booth.item")} items={items} defaultValue={items[0]?.value} />
                <NwInputField name="qty" type="number" min={-1000} max={1000} label={t("nw.deal.qty")} hint={t("nw.admin.adjust.qtyHint")} errors={errors} required />
                <NwInputField name="reason" maxLength={300} label={t("nw.post.reason")} errors={errors} required />
              </div>
              {state.status === "error" && state.message && !state.fieldErrors && (
                <Alert variant="destructive">
                  <AlertDescription>{t(state.message, state.params)}</AlertDescription>
                </Alert>
              )}
            </FieldGroup>
          </FieldSet>
        </CardContent>
        <CardFooter className="mt-6 justify-end">
          <Button type="submit" disabled={pending || teams.length === 0}>
            {pending && <Spinner />}
            {t("nw.admin.adjust.save")}
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}
