"use client";

import { useState } from "react";
import { RotateCcwIcon } from "lucide-react";
import { resetNwGame } from "@/lib/actions/admin-nusantara-war";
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
import { Card, CardAction, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";

// For rehearsals: clears all progress and gives every team its starting money again. Typing RESET is the guard.
export function NwResetCard() {
  const { t } = useI18n();
  const { open, setOpen, pending, run } = useConfirmAction();
  const [confirm, setConfirm] = useState("");

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("nw.admin.reset.title")}</CardTitle>
        <CardDescription>{t("nw.admin.reset.lead")}</CardDescription>
        <CardAction>
          <AlertDialog
            open={open}
            onOpenChange={(next) => {
              setOpen(next);
              setConfirm("");
            }}
          >
            <AlertDialogTrigger render={<Button variant="destructive" />}>
              <RotateCcwIcon />
              {t("nw.admin.reset.action")}
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>{t("nw.admin.reset.confirmTitle")}</AlertDialogTitle>
                <AlertDialogDescription>{t("nw.admin.reset.confirm")}</AlertDialogDescription>
              </AlertDialogHeader>
              <Field>
                <FieldLabel htmlFor="nw-reset-confirm">{t("nw.admin.reset.typeLabel")}</FieldLabel>
                <Input
                  id="nw-reset-confirm"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  autoComplete="off"
                  className="font-mono tracking-widest"
                />
              </Field>
              <AlertDialogFooter>
                <AlertDialogCancel disabled={pending}>{t("common.cancel")}</AlertDialogCancel>
                <AlertDialogAction
                  variant="destructive"
                  disabled={pending || confirm !== "RESET"}
                  onClick={() => run(() => resetNwGame(confirm), "nw.admin.reset.done")}
                >
                  {pending && <Spinner />}
                  {t("nw.admin.reset.action")}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </CardAction>
      </CardHeader>
    </Card>
  );
}
