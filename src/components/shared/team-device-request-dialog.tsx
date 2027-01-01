"use client";

import { useState } from "react";
import { TriangleAlertIcon } from "lucide-react";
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
} from "@/components/ui/alert-dialog";
import { Spinner } from "@/components/ui/spinner";
import { DeviceRequestCountdown } from "@/components/shared/device-request-countdown";
import type { TeamDeviceRequestDialogProps } from "@/types/team-device";

// On the active device when another device of the team asks to take over. It stays open until answered or until the
// request expires (the guard then unmounts it); Escape does not dismiss it, so the answer is always a choice.
export function TeamDeviceRequestDialog({ competitionType, state, onAnswer }: TeamDeviceRequestDialogProps) {
  const { t } = useI18n();
  const [pending, setPending] = useState<"approve" | "reject" | null>(null);

  const reply = async (approve: boolean) => {
    setPending(approve ? "approve" : "reject");
    await onAnswer(approve);
    setPending(null);
  };

  return (
    <AlertDialog open>
      <AlertDialogContent className="gap-3 p-5 data-[size=default]:max-w-[calc(100%-2rem)] data-[size=default]:sm:max-w-[30rem]">
        <AlertDialogHeader className="place-items-start text-left">
          <AlertDialogTitle className="text-lg font-semibold">{t("cp.device.requestTitle")}</AlertDialogTitle>
          <AlertDialogDescription className="text-wrap">
            {t("cp.device.requestLead", {
              name: state.requestName ?? t("cp.device.someone"),
              device: state.requestLabel || t("cp.device.unknownDevice"),
            })}
          </AlertDialogDescription>
        </AlertDialogHeader>
        {competitionType === "competitive_programming" && (
          <p className="flex items-start gap-2 text-sm">
            <TriangleAlertIcon aria-hidden className="text-warning mt-0.5 size-4 shrink-0" />
            {t("cp.device.requestCode")}
          </p>
        )}
        <div className="flex items-center justify-between gap-4 border-t pt-3">
          <p className="text-muted-foreground text-xs">{t("cp.device.requestTimeout")}</p>
          <DeviceRequestCountdown requestAt={state.requestAt} label={t("cp.device.requestValid")} className="shrink-0 text-base" />
        </div>
        <AlertDialogFooter className="m-0 border-0 bg-transparent p-0">
          <AlertDialogCancel size="lg" className="bg-card h-11 px-4 sm:h-9" disabled={pending !== null} onClick={() => void reply(false)}>
            {pending === "reject" && <Spinner />}
            {t("cp.device.reject")}
          </AlertDialogCancel>
          <AlertDialogAction size="lg" className="h-11 px-4 sm:h-9" disabled={pending !== null} onClick={() => void reply(true)}>
            {pending === "approve" && <Spinner />}
            {t("cp.device.approve")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
