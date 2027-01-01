"use client";

import { useState } from "react";
import Link from "next/link";
import { CircleXIcon, ClockIcon, LaptopIcon, LogOutIcon } from "lucide-react";
import { useI18n } from "@/hooks/use-i18n";
import { formatWibTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { localePath } from "@/lib/i18n/config";
import { Button, buttonVariants } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { DeviceFact } from "@/components/shared/device-fact";
import { DeviceGate } from "@/components/shared/device-gate";
import { DeviceRequestCountdown } from "@/components/shared/device-request-countdown";
import type { TeamDeviceLockScreenProps } from "@/types/team-device";

// Shown instead of the contest pages on a device that does not hold its team.
export function TeamDeviceLockScreen({ competitionType, state, movedAway, onRequest, bar }: TeamDeviceLockScreenProps) {
  const { t, lang } = useI18n();
  const [pending, setPending] = useState(false);

  const waiting = state.status === "waiting";
  const answered = state.status === "rejected" || state.status === "expired";
  const moved = !waiting && !answered && movedAway;
  const blocked = !waiting && !answered && !movedAway;

  const view = (() => {
    switch (state.status) {
      case "waiting":
        return { icon: <Spinner />, title: "cp.device.waitingTitle", lead: "cp.device.waitingLead", action: null };
      case "rejected":
        return { icon: <CircleXIcon />, title: "cp.device.rejectedTitle", lead: "cp.device.rejectedLead", action: "cp.device.askAgain" };
      case "expired":
        return { icon: <ClockIcon />, title: "cp.device.expiredTitle", lead: "cp.device.expiredLead", action: "cp.device.askAgain" };
      default:
        return movedAway
          ? { icon: <LogOutIcon />, title: "cp.device.movedTitle", lead: "cp.device.movedLead", action: "cp.device.useHere" }
          : { icon: <LaptopIcon />, title: "cp.device.blockedTitle", lead: "cp.device.blockedLead", action: "cp.device.ask" };
    }
  })();

  // Only one request at a time: another device of the team is already asking.
  const otherAsking = state.status === "blocked" && state.requestAt !== null;

  // {time} stays in the text so the clock can be set in the mono face.
  const [beforeTime, afterTime = ""] = t("cp.device.holder", { name: state.holderName ?? t("cp.device.someone") }).split("{time}");

  const ask = async () => {
    setPending(true);
    await onRequest();
    setPending(false);
  };

  return (
    <DeviceGate
      competitionType={competitionType}
      bar={bar}
      icon={view.icon}
      title={t(view.title)}
      lead={t(view.lead)}
      hint={blocked ? t("cp.device.offlineHint") : null}
      actions={
        view.action && (
          <>
            <Button size="lg" className="h-11 px-4 sm:h-9" disabled={pending || otherAsking} onClick={() => void ask()}>
              {pending && <Spinner />}
              {t(view.action)}
            </Button>
            {!answered && (
              <Link href={localePath(lang, "/dashboard")} className={cn(buttonVariants({ variant: "outline", size: "lg" }), "bg-card h-11 px-4 sm:h-9")}>
                {t("cp.device.dashboard")}
              </Link>
            )}
          </>
        )
      }
    >
      {waiting && (
        <div className="mt-3">
          <p className="text-muted-foreground text-xs font-medium">{t("cp.device.requestValid")}</p>
          <DeviceRequestCountdown requestAt={state.requestAt} label={t("cp.device.requestValid")} className="text-4xl" />
        </div>
      )}
      {!moved && (
        <dl className="mt-4 border-t">
          <DeviceFact label={t("cp.device.activeDevice")} device={state.holderLabel}>
            {beforeTime}
            <span className="font-mono">{state.holderSince ? formatWibTime(state.holderSince, lang) : "–"}</span>
            {afterTime}
          </DeviceFact>
          {waiting && (
            <DeviceFact label={t("cp.device.thisDevice")} device={state.ownLabel}>
              {state.ownLabel || t("cp.device.unknownDevice")}
            </DeviceFact>
          )}
        </dl>
      )}
      {otherAsking && (
        <p className="mt-3 flex items-start gap-2">
          <Spinner className="mt-0.5 shrink-0" />
          {t("cp.device.otherAsking", { name: state.requestName ?? t("cp.device.someone") })}
        </p>
      )}
    </DeviceGate>
  );
}
