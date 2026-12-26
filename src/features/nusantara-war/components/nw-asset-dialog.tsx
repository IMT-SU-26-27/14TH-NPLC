"use client";

import { useState } from "react";
import { PencilIcon } from "lucide-react";
import { saveNwAsset } from "@/lib/actions/admin-nusantara-war";
import { keepInputOnError } from "@/lib/keep-input";
import { useDialogFormAction } from "@/hooks/use-dialog-form-action";
import { useI18n } from "@/hooks/use-i18n";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { FieldGroup } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { NwInputField } from "@/features/nusantara-war/components/nw-input-field";
import type { NwAssetDialogProps } from "@/types/nusantara-war";

export function NwAssetDialog({ asset }: NwAssetDialogProps) {
  const { t } = useI18n();
  // The investment as it was when the dialog opened: another admin's change while it is open must not mix with what is typed.
  const [loaded, setLoaded] = useState(asset);
  const { open, setOpen, state, action, pending } = useDialogFormAction(saveNwAsset.bind(null, loaded));
  const errors = state.fieldErrors ?? {};

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) setLoaded(asset);
      }}
    >
      <DialogTrigger render={<Button variant="outline" size="sm" aria-label={t("nw.admin.items.editOf", { name: asset.name })} />}>
        <PencilIcon />
        {t("nw.admin.items.edit")}
      </DialogTrigger>
      <DialogContent>
        <form action={action} onReset={keepInputOnError(state)} className="space-y-6">
          <DialogHeader>
            <DialogTitle>{t("nw.admin.assets.edit")}</DialogTitle>
            <DialogDescription>{t("nw.admin.assets.dialogLead")}</DialogDescription>
          </DialogHeader>
          <input type="hidden" name="id" value={asset.id} />
          <FieldGroup>
            <NwInputField name="name" maxLength={40} defaultValue={loaded.name} label={t("nw.admin.items.name")} errors={errors} required />
            <NwInputField name="basePrice" type="number" min={1} defaultValue={loaded.base_price} label={t("nw.admin.assets.basePrice")} errors={errors} required />
            <NwInputField
              name="sigmaPct"
              type="number"
              min={0}
              max={50}
              step="any"
              defaultValue={Number((loaded.sigma * 100).toFixed(2))}
              label={t("nw.admin.assets.sigma")}
              hint={t("nw.admin.assets.sigmaHint")}
              errors={errors}
              required
            />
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
