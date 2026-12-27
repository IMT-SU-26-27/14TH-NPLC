"use client";

import { ExpandIcon } from "lucide-react";
import { useI18n } from "@/hooks/use-i18n";
import { Button } from "@/components/ui/button";
import { ContestNotice } from "@/features/cp/components/contest-notice";
import type { FullscreenNoticeProps } from "@/types/cp";

// Asks for fullscreen, with a countdown while it can still be entered without a warning.
export function FullscreenNotice({ secondsLeft, exited, onEnter }: FullscreenNoticeProps) {
  const { t } = useI18n();
  const counting = secondsLeft !== null;
  const back = counting && exited;
  return (
    <ContestNotice
      tone={counting ? "warning" : "default"}
      icon={<ExpandIcon />}
      lead={t(back ? "cp.contest.leave.exitedFullscreen" : "cp.contest.leave.fullscreenRequired")}
      quiet={counting}
      action={
        <Button size="sm" className="max-lg:h-11" onClick={onEnter}>
          {t(back ? "cp.contest.leave.backToFullscreen" : "cp.contest.leave.enterFullscreen")}
        </Button>
      }
    >
      {counting
        ? t(back ? "cp.contest.leave.returnWithin" : "cp.contest.leave.enterWithin", { time: `0:${String(secondsLeft).padStart(2, "0")}` })
        : t("cp.contest.leave.fullscreenRule")}
    </ContestNotice>
  );
}
