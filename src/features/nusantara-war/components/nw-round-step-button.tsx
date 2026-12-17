"use client";

import { changeNwRound } from "@/lib/actions/admin-nusantara-war";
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
import type { NwRoundStepButtonProps } from "@/types/nusantara-war";

// Start and convert change every team's money, so they ask first. Pause and resume act at once: they are pressed
// when something goes wrong on the floor and must not wait for a second click.
export function NwRoundStepButton({ step, round, variant = "default" }: NwRoundStepButtonProps) {
  const { t } = useI18n();
  const { open, setOpen, pending, run } = useConfirmAction();
  const label = t(`nw.admin.round.action.${step}`, { round: round ?? "" });
  const act = () => run(() => changeNwRound(step, round), `nw.admin.round.done.${step}`);

  if (step === "pause" || step === "resume") {
    return (
      <Button variant={variant} disabled={pending} onClick={act}>
        {pending && <Spinner />}
        {label}
      </Button>
    );
  }

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger render={<Button variant={variant} />}>{label}</AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{label}?</AlertDialogTitle>
          <AlertDialogDescription>{t(`nw.admin.round.confirm.${step}`, { round: round ?? "" })}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>{t("common.cancel")}</AlertDialogCancel>
          <AlertDialogAction disabled={pending} onClick={act}>
            {pending && <Spinner />}
            {label}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
