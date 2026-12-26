"use client";

import { useState } from "react";
import { saveNwEvent } from "@/lib/actions/admin-nusantara-war";
import { keepInputOnError } from "@/lib/keep-input";
import { NW_EVENT_TYPES } from "@/lib/validations/nusantara-war";
import { useActionToast } from "@/hooks/use-action-toast";
import { useI18n } from "@/hooks/use-i18n";
import { useKeyedFormAction } from "@/hooks/use-keyed-form-action";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldContent, FieldDescription, FieldGroup, FieldLabel, FieldSet } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { NwEventFields } from "@/features/nusantara-war/components/nw-event-fields";
import { NwInputField } from "@/features/nusantara-war/components/nw-input-field";
import { NwSelectField } from "@/features/nusantara-war/components/nw-select-field";
import type { NwEventFormProps, NwEventType } from "@/types/nusantara-war";

export function NwEventForm({ options, currentRound }: NwEventFormProps) {
  const { t } = useI18n();
  const [state, action, pending] = useKeyedFormAction(saveNwEvent);
  const [type, setType] = useState<NwEventType>("investment");
  const [when, setWhen] = useState("scheduled");
  const [picked, setPicked] = useState(() => (options.rounds.find((r) => r.value === String(currentRound)) ?? options.rounds[0])?.value ?? "");
  const [announce, setAnnounce] = useState(true);
  const errors = state.fieldErrors ?? {};
  useActionToast(state, { successOnly: true });

  const types = NW_EVENT_TYPES.map((value) => ({ value, label: t(`nw.admin.events.type.${value}`) }));
  const times = (["scheduled", "now"] as const).map((value) => ({ value, label: t(`nw.admin.events.when.${value}`) }));
  // A round that has ended leaves the list. The admin picks again: the event must not move to the next round by itself.
  const round = options.rounds.find((r) => r.value === picked);

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("nw.admin.events.newTitle")}</CardTitle>
        <CardDescription>{t("nw.admin.events.newLead")}</CardDescription>
      </CardHeader>
      <form
        action={action}
        onReset={(event) => {
          keepInputOnError(state)(event);
          if (!event.defaultPrevented) setAnnounce(true);
        }}
      >
        <CardContent>
          {/* The fields empty after the save: a word typed meanwhile would vanish. */}
          <FieldSet disabled={pending}>
            <FieldGroup>
              <div className="grid items-start gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <NwSelectField name="type" label={t("nw.admin.events.typeLabel")} items={types} value={type} onValueChange={(value) => setType(value as NwEventType)} />
                <NwSelectField name="when" label={t("nw.admin.events.whenLabel")} items={times} value={when} onValueChange={setWhen} />
                {when === "scheduled" && (
                  <>
                    <NwSelectField name="round" label={t("nw.admin.rounds.round")} items={options.rounds} value={picked} onValueChange={setPicked} />
                    <NwInputField name="minute" type="number" min={0} max={240} step="any" label={t("nw.admin.events.minute")} errors={errors} required />
                  </>
                )}
              </div>
              <div className="grid items-start gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <NwEventFields key={type} type={type} options={options} errors={errors} />
              </div>
              <Field orientation="horizontal">
                {/* Sent by hand: after a save the browser turns the switch's own hidden checkbox back on while it still shows off. */}
                <input type="hidden" name="announce" value={announce ? "on" : ""} />
                <Switch id="nw-announce" checked={announce} onCheckedChange={setAnnounce} />
                <FieldContent>
                  <FieldLabel htmlFor="nw-announce">{t("nw.admin.events.announce")}</FieldLabel>
                  <FieldDescription>{t("nw.admin.events.announceHint")}</FieldDescription>
                </FieldContent>
              </Field>
              <NwInputField name="announcement" maxLength={200} label={t("nw.admin.events.announcement")} errors={errors} />
              {state.status === "error" && state.message && (
                <Alert variant="destructive">
                  <AlertDescription>{t(state.message, state.params)}</AlertDescription>
                </Alert>
              )}
            </FieldGroup>
          </FieldSet>
        </CardContent>
        <CardFooter className="mt-6 justify-end">
          <Button type="submit" variant={when === "now" ? "destructive" : "default"} disabled={pending || (when === "scheduled" && !round)}>
            {pending && <Spinner />}
            {t(when === "now" ? "nw.admin.events.runNow" : "nw.admin.events.schedule")}
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}
