"use client";

import { useActionState, useEffect } from "react";
import { toast } from "sonner";
import { saveNwSettings } from "@/lib/actions/admin-nusantara-war";
import { initialFormState } from "@/lib/form";
import { keepInputOnError } from "@/lib/keep-input";
import { NW_FLAG_SETTINGS, NW_LEADERBOARD_METRICS, NW_NUMBER_SETTINGS } from "@/lib/validations/nusantara-war";
import { useI18n } from "@/hooks/use-i18n";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldContent, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import type { NwSettingGroup, NwSettingsFormProps } from "@/types/nusantara-war";

// Every number of the rules in one form. Changes apply to what happens next; money already paid stays.
export function NwSettingsForm({ settings }: NwSettingsFormProps) {
  const [state, action, pending] = useActionState(saveNwSettings.bind(null, settings), initialFormState);
  const { t, fieldErrors } = useI18n();
  const errors = state.fieldErrors ?? {};
  const metrics = NW_LEADERBOARD_METRICS.map((value) => ({ value, label: t(`nw.admin.settings.metric.${value}`) }));

  useEffect(() => {
    if (state.status === "success" && state.message) toast.success(t(state.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- toast once per action result
  }, [state]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("nw.admin.settings.title")}</CardTitle>
        <CardDescription>{t("nw.admin.settings.lead")}</CardDescription>
      </CardHeader>
      {/* The key loads the saved values into the switches and selects too, which ignore a new default. */}
      <form key={JSON.stringify(settings)} action={action} onReset={keepInputOnError(state)}>
        <CardContent>
          <FieldGroup>
            {(Object.keys(NW_NUMBER_SETTINGS) as NwSettingGroup[]).map((group) => (
              <FieldSet key={group}>
                <FieldLegend>{t(`nw.admin.settings.group.${group}`)}</FieldLegend>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {NW_NUMBER_SETTINGS[group].map((f) => (
                    <Field key={f.key} data-invalid={!!errors[f.key]}>
                      <FieldLabel htmlFor={`nw-${f.key}`}>{t(`nw.admin.settings.field.${f.key}`)}</FieldLabel>
                      <Input
                        id={`nw-${f.key}`}
                        name={f.key}
                        type="number"
                        min={f.min}
                        max={f.max}
                        step={f.step}
                        defaultValue={settings[f.key]}
                        aria-invalid={!!errors[f.key]}
                        className="tabular-nums"
                        required
                      />
                      <FieldError errors={fieldErrors(errors[f.key])} />
                    </Field>
                  ))}
                  {group === "game" && (
                    <Field>
                      <FieldLabel>{t("nw.admin.settings.field.leaderboard_metric")}</FieldLabel>
                      <Select name="leaderboard_metric" items={metrics} defaultValue={settings.leaderboard_metric}>
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {metrics.map((item) => (
                            <SelectItem key={item.value} value={item.value}>
                              {item.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </Field>
                  )}
                </div>
              </FieldSet>
            ))}
            <FieldSet>
              <FieldLegend>{t("nw.admin.settings.group.switches")}</FieldLegend>
              {NW_FLAG_SETTINGS.map((key) => (
                <Field key={key} orientation="horizontal">
                  <Switch id={`nw-${key}`} name={key} defaultChecked={settings[key]} />
                  <FieldContent>
                    <FieldLabel htmlFor={`nw-${key}`}>{t(`nw.admin.settings.field.${key}`)}</FieldLabel>
                    <FieldDescription>{t(`nw.admin.settings.hint.${key}`)}</FieldDescription>
                  </FieldContent>
                </Field>
              ))}
            </FieldSet>
            {state.status === "error" && state.message && (
              <Alert variant="destructive">
                <AlertDescription>{t(state.message, state.params)}</AlertDescription>
              </Alert>
            )}
          </FieldGroup>
        </CardContent>
        <CardFooter className="mt-6 justify-end">
          <Button type="submit" disabled={pending}>
            {pending && <Spinner />}
            {t("nw.admin.settings.save")}
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}
