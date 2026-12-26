"use client";

import { PlayIcon, SendIcon, TimerIcon } from "lucide-react";
import { useI18n } from "@/hooks/use-i18n";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import type { JudgeButtonsProps } from "@/types/cp";

// Run and Submit. During the cooldown Submit counts down to the next one.
export function JudgeButtons({ pending, cooldownLeft, closed, onRun, onSubmit }: JudgeButtonsProps) {
  const { t } = useI18n();
  const busy = pending !== null;
  const waiting = cooldownLeft > 0 && !closed;
  const wait = `${Math.floor(cooldownLeft / 60)}:${String(cooldownLeft % 60).padStart(2, "0")}`;

  return (
    <>
      <Button variant="outline" className="bg-card" onClick={onRun} disabled={busy || closed}>
        {pending === "run" ? <Spinner /> : <PlayIcon />}
        {t("cp.contest.code.run")}
      </Button>
      <Button onClick={onSubmit} disabled={busy || closed || waiting} className="tabular-nums">
        {waiting ? <TimerIcon /> : pending === "submit" ? <Spinner /> : <SendIcon />}
        {waiting
          ? t("cp.contest.code.cooldownButton", { time: wait })
          : t(pending === "submit" ? "cp.contest.code.sending" : "cp.contest.code.submit")}
      </Button>
    </>
  );
}
