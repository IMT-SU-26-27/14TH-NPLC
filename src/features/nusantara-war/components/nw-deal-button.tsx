"use client";

import { useState, useTransition } from "react";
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
import type { NwDealButtonProps } from "@/types/nusantara-war";

// Every deal is confirmed with the team standing there: nothing at a booth can be undone. deal is null while the form
// is not filled in.
export function NwDealButton({ deal, label, description, disabled, onDeal, onDone, variant = "default", className }: NwDealButtonProps) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger render={<Button variant={variant} className={className} disabled={disabled || !deal} />}>{label}</AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{label}?</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>{t("common.cancel")}</AlertDialogCancel>
          <AlertDialogAction
            // !open: the button stays on screen while the dialog fades out, and a tap then would be a second deal.
            disabled={pending || !deal || !open}
            onClick={() =>
              startTransition(async () => {
                if (deal && (await onDeal(deal))) onDone?.();
                setOpen(false);
              })
            }
          >
            {pending && <Spinner />}
            {label}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
