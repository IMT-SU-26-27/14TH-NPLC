"use client";

import { LogOutIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatAwayDuration, formatWibClock } from "@/lib/format";
import { useI18n } from "@/hooks/use-i18n";
import { CP_FOCUS_WARNING_LIMIT } from "@/lib/validations/cp";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import type { FocusWarningBannerProps } from "@/types/cp";

// A warning the team just got: how long it was away and when. Red at the limit, when the committee may disqualify.
export function FocusWarningBanner({ warning, onDismiss }: FocusWarningBannerProps) {
  const { t, lang } = useI18n();
  const reached = warning.count >= CP_FOCUS_WARNING_LIMIT;
  const clock = (ms: number) => formatWibClock(new Date(ms).toISOString(), lang);
  const detail = warning.away
    ? t(warning.away.kind === "fullscreen_exit" ? "cp.contest.leave.returnedFullscreen" : "cp.contest.leave.returned", {
        duration: formatAwayDuration(Math.max(1000, warning.away.ms), lang),
        from: clock(warning.away.returnedAt - warning.away.ms),
        to: clock(warning.away.returnedAt),
      })
    : t("cp.focus.returnedReload");

  return (
    <Alert
      className={cn(
        "flex items-center gap-3 px-3.5 py-2 *:[svg]:shrink-0 *:[svg]:translate-y-0",
        reached ? "border-destructive/50 *:[svg]:text-destructive" : "border-warning-border *:[svg]:text-warning",
      )}
    >
      <LogOutIcon />
      <AlertDescription className="text-foreground min-w-0 flex-1 text-xs min-[90rem]:text-sm">
        <strong className="font-semibold">{t("cp.contest.switcher.warnings", { count: warning.count, limit: CP_FOCUS_WARNING_LIMIT })}</strong>
        {" · "}
        {detail}
        {reached && ` ${t("cp.focus.warningReached")}`}
      </AlertDescription>
      <Button variant="ghost" className="max-md:h-11" onClick={onDismiss}>
        {t("cp.contest.leave.gotIt")}
      </Button>
    </Alert>
  );
}
