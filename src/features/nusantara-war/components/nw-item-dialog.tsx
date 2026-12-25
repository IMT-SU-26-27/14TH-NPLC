"use client";

import { useState } from "react";
import { PencilIcon, PlusIcon } from "lucide-react";
import { saveNwItem } from "@/lib/actions/admin-nusantara-war";
import { keepInputOnError } from "@/lib/keep-input";
import { NW_ITEM_KINDS } from "@/lib/validations/nusantara-war";
import { useDialogFormAction } from "@/hooks/use-dialog-form-action";
import { useI18n } from "@/hooks/use-i18n";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { NwInputField } from "@/features/nusantara-war/components/nw-input-field";
import { NwSelectField } from "@/features/nusantara-war/components/nw-select-field";
import type { NwItemDialogProps } from "@/types/nusantara-war";

export function NwItemDialog({ item }: NwItemDialogProps) {
  const { t } = useI18n();
  // The item as it was when the dialog opened: another admin's change while it is open must not mix with what is typed.
  const [loaded, setLoaded] = useState(item);
  const { open, setOpen, state, action, pending } = useDialogFormAction(saveNwItem.bind(null, loaded));
  const [kind, setKind] = useState<string>(item?.kind ?? "attack");
  const errors = state.fieldErrors ?? {};
  const kinds = NW_ITEM_KINDS.map((value) => ({ value, label: t(`nw.item.kind.${value}`) }));

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) {
          setLoaded(item);
          setKind(item?.kind ?? "attack");
        }
      }}
    >
      <DialogTrigger render={<Button variant="outline" size="sm" aria-label={item ? t("nw.admin.items.editOf", { name: item.name }) : undefined} />}>
        {item ? <PencilIcon /> : <PlusIcon />}
        {t(item ? "nw.admin.items.edit" : "nw.admin.items.add")}
      </DialogTrigger>
      <DialogContent>
        <form action={action} onReset={keepInputOnError(state)} className="space-y-6">
          <DialogHeader>
            <DialogTitle>{t(item ? "nw.admin.items.edit" : "nw.admin.items.add")}</DialogTitle>
            <DialogDescription>{t("nw.admin.items.dialogLead")}</DialogDescription>
          </DialogHeader>
          {item && <input type="hidden" name="id" value={item.id} />}
          <FieldGroup>
            <NwInputField name="name" maxLength={60} defaultValue={loaded?.name} label={t("nw.admin.items.name")} errors={errors} required />
            <div className="grid items-start gap-4 sm:grid-cols-2">
              <NwSelectField name="kind" label={t("nw.admin.items.kind")} items={kinds} value={kind} onValueChange={setKind} />
              <NwInputField name="amount" type="number" min={1} max={10000} defaultValue={loaded?.amount} label={t("nw.admin.items.amount")} errors={errors} required />
              <NwInputField name="price" type="number" min={0} defaultValue={loaded?.price} label={t("nw.admin.items.price")} errors={errors} required />
              <NwInputField
                name="dropWeight"
                type="number"
                min={0}
                max={1000}
                defaultValue={loaded?.drop_weight ?? 0}
                label={t("nw.admin.items.dropWeight")}
                hint={t("nw.admin.items.dropWeightHint")}
                errors={errors}
                required
              />
            </div>
            {kind === "heal" && (
              <Field orientation="horizontal">
                <Switch id={`percent-${item?.id}`} name="isPercent" defaultChecked={loaded?.is_percent} />
                <FieldLabel htmlFor={`percent-${item?.id}`}>{t("nw.admin.items.percent")}</FieldLabel>
              </Field>
            )}
            <Field orientation="horizontal">
              <Switch id={`active-${item?.id}`} name="isActive" defaultChecked={loaded?.is_active ?? true} />
              <FieldLabel htmlFor={`active-${item?.id}`}>{t("nw.admin.items.onSale")}</FieldLabel>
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
              {t("common.save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
