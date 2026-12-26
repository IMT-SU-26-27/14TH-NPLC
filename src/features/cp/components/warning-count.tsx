"use client";

import { InfoIcon, TriangleAlertIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { useContestClosed } from "@/hooks/use-contest-closed";
import { useFocusWarning } from "@/hooks/use-focus-warning";
import { useFullscreenReminder } from "@/hooks/use-fullscreen-reminder";
import { useI18n } from "@/hooks/use-i18n";
import { CP_FOCUS_WARNING_LIMIT, CP_FULLSCREEN_GRACE_SECONDS } from "@/lib/validations/cp";
import { ContestNotice } from "@/features/cp/components/contest-notice";
import { FocusWarningBanner } from "@/features/cp/components/focus-warning-banner";
import { FullscreenNotice } from "@/features/cp/components/fullscreen-notice";
import type { WarningCountProps } from "@/types/cp";

// The one slot for everything about leaving the contest page, most urgent first: back to fullscreen in time, a warning
// just given, fullscreen required, the limit reached, and otherwise the team's warnings with the rule behind them.
export function WarningCount({ count, monitored }: WarningCountProps) {
  const { t } = useI18n();
  const closed = useContestClosed();
  const { warning, dismiss } = useFocusWarning();
  const fullscreen = useFullscreenReminder(CP_FULLSCREEN_GRACE_SECONDS);
  const active = monitored && closed === null;
  const askFullscreen = active && fullscreen.needed;
  // The new warning is known before the page has refreshed its count.
  const total = Math.max(count, warning?.count ?? 0);
  const lead = t("cp.contest.switcher.warnings", { count: total, limit: CP_FOCUS_WARNING_LIMIT });

  const notice =
    askFullscreen && fullscreen.secondsLeft !== null ? (
      <FullscreenNotice secondsLeft={fullscreen.secondsLeft} onEnter={fullscreen.enter} />
    ) : active && warning && total < CP_FOCUS_WARNING_LIMIT ? (
      <FocusWarningBanner warning={warning} onDismiss={dismiss} />
    ) : askFullscreen ? (
      <FullscreenNotice secondsLeft={null} onEnter={fullscreen.enter} />
    ) : total >= CP_FOCUS_WARNING_LIMIT ? (
      <ContestNotice tone="destructive" icon={<TriangleAlertIcon />} lead={lead}>
        · {t("cp.focus.warningReached")}
      </ContestNotice>
    ) : null;

  if (notice) return <div className="min-w-0 lg:flex-1">{notice}</div>;
  return (
    <p className="text-muted-foreground flex min-w-0 items-center gap-1.5 text-xs min-[90rem]:text-sm lg:flex-1 lg:justify-end">
      <InfoIcon aria-hidden className="size-3.5 shrink-0" />
      <span>
        <strong className={cn("text-foreground font-semibold", total > 0 && "text-warning")}>{lead}</strong>
        {" · "}
        {t("cp.contest.switcher.warningRule")}
      </span>
    </p>
  );
}
