"use client";

import { LogOutIcon } from "lucide-react";
import { formatAwayDuration, formatWibClock } from "@/lib/format";
import { useI18n } from "@/hooks/use-i18n";
import { CP_FOCUS_WARNING_LIMIT } from "@/lib/validations/cp";
import { Button } from "@/components/ui/button";
import { ContestNotice } from "@/features/cp/components/contest-notice";
import type { FocusWarningBannerProps } from "@/types/cp";

// A warning the team just got: how long it was away and when.
export function FocusWarningBanner({ warning, onDismiss }: FocusWarningBannerProps) {
  const { t, lang } = useI18n();
  const clock = (ms: number) => formatWibClock(new Date(ms).toISOString(), lang);
  const { away } = warning;

  return (
    <ContestNotice
      tone="warning"
      icon={<LogOutIcon />}
      lead={t("cp.contest.switcher.warnings", { count: warning.count, limit: CP_FOCUS_WARNING_LIMIT })}
      action={
        <Button variant="ghost" size="sm" className="max-lg:h-11" onClick={onDismiss}>
          {t("cp.contest.leave.gotIt")}
        </Button>
      }
    >
      ·{" "}
      {away
        ? t(away.kind === "fullscreen_exit" ? "cp.contest.leave.returnedFullscreen" : "cp.contest.leave.returned", {
            duration: formatAwayDuration(Math.max(1000, away.ms), lang),
            from: clock(away.returnedAt - away.ms),
            to: clock(away.returnedAt),
          })
        : t("cp.focus.returnedReload")}
    </ContestNotice>
  );
}
