"use client";

import { useState } from "react";
import { SnowflakeIcon, SunIcon } from "lucide-react";
import { setRallyLeaderboardFrozen } from "@/lib/actions/admin-rally";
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
import type { RallyFreezeButtonProps } from "@/types/rally";

export function RallyFreezeButton({ competitionId, frozen }: RallyFreezeButtonProps) {
  const { t } = useI18n();
  const { open, setOpen, pending, run } = useConfirmAction();
  // The board can freeze by itself or by another admin while the dialog is open: the dialog keeps what it asked.
  const [unfreezing, setUnfreezing] = useState(frozen);
  const Icon = frozen ? SunIcon : SnowflakeIcon;
  const label = (on: boolean) => t(on ? "rally.leaderboard.unfreeze" : "rally.leaderboard.freeze");

  function change(next: boolean) {
    if (next) setUnfreezing(frozen);
    setOpen(next);
  }

  return (
    <AlertDialog open={open} onOpenChange={change}>
      <AlertDialogTrigger render={<Button variant="outline" />}>
        <Icon />
        {label(frozen)}
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t(unfreezing ? "rally.leaderboard.unfreezeTitle" : "rally.leaderboard.freezeTitle")}</AlertDialogTitle>
          <AlertDialogDescription>{t(unfreezing ? "rally.leaderboard.unfreezeDescription" : "rally.leaderboard.freezeDescription")}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>{t("common.cancel")}</AlertDialogCancel>
          <AlertDialogAction disabled={pending} onClick={() => run(() => setRallyLeaderboardFrozen(competitionId, !unfreezing), "rally.leaderboard.frozenDone")}>
            {pending && <Spinner />}
            {label(unfreezing)}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
