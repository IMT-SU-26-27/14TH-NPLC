"use client";

import { useConfirmAction } from "@/hooks/use-confirm-action";
import { useI18n } from "@/hooks/use-i18n";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import type { NwConfirmButtonProps } from "@/types/nusantara-war";

// texts: a dictionary object with label, confirm and done.
export function NwConfirmButton({ texts, action, variant = "outline" }: NwConfirmButtonProps) {
  const { t } = useI18n();
  const { open, setOpen, pending, run } = useConfirmAction();

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger render={<Button size="sm" variant={variant} />}>{t(`${texts}.label`)}</AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t(`${texts}.label`)}?</AlertDialogTitle>
          <AlertDialogDescription>{t(`${texts}.confirm`)}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>{t("common.cancel")}</AlertDialogCancel>
          <AlertDialogAction disabled={pending} onClick={() => run(action, `${texts}.done`)}>
            {pending && <Spinner />}
            {t(`${texts}.label`)}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
