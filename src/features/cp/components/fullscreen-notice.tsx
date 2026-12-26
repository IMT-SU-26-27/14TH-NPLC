"use client";

import { ExpandIcon } from "lucide-react";
import { useI18n } from "@/hooks/use-i18n";
import { Button } from "@/components/ui/button";
import { ContestNotice } from "@/features/cp/components/contest-notice";
import type { FullscreenNoticeProps } from "@/types/cp";

// Asks for fullscreen: at the start of the contest, and with a countdown right after leaving it.
export function FullscreenNotice({ secondsLeft, onEnter }: FullscreenNoticeProps) {
  const { t } = useI18n();
  const leaving = secondsLeft !== null;
  return (
    <ContestNotice
      tone={leaving ? "warning" : "default"}
      icon={<ExpandIcon />}
      lead={t(leaving ? "cp.contest.leave.exitedFullscreen" : "cp.contest.leave.fullscreenRequired")}
      quiet={leaving}
      action={
        <Button size="sm" className="max-lg:h-11" onClick={onEnter}>
          {t(leaving ? "cp.contest.leave.backToFullscreen" : "cp.contest.leave.enterFullscreen")}
        </Button>
      }
    >
      {leaving
        ? t("cp.contest.leave.returnWithin", { time: `0:${String(secondsLeft).padStart(2, "0")}` })
        : t("cp.contest.leave.fullscreenRule")}
    </ContestNotice>
  );
}
