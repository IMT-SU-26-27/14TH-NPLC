"use client";

import { UserPlusIcon } from "lucide-react";
import { setupNwTeams } from "@/lib/actions/admin-nusantara-war";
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

export function NwSetupTeamsButton() {
  const { t } = useI18n();
  const { open, setOpen, pending, run } = useConfirmAction();

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger render={<Button />}>
        <UserPlusIcon />
        {t("nw.admin.teams.setup")}
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t("nw.admin.teams.setupTitle")}</AlertDialogTitle>
          <AlertDialogDescription>{t("nw.admin.teams.setupDescription")}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>{t("common.cancel")}</AlertDialogCancel>
          <AlertDialogAction disabled={pending} onClick={() => run(setupNwTeams, "nw.admin.teams.added")}>
            {pending && <Spinner />}
            {t("nw.admin.teams.setup")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
