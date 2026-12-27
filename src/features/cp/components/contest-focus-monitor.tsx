"use client";

import { usePathname, useRouter } from "next/navigation";
import { ExpandIcon, ShieldAlertIcon } from "lucide-react";
import { toast } from "sonner";
import { useFocusMonitor } from "@/hooks/use-focus-monitor";
import { useFullscreenReminder } from "@/hooks/use-fullscreen-reminder";
import { useI18n } from "@/hooks/use-i18n";
import { announceFocusWarning } from "@/lib/cp/focus-warning";
import { formatDuration } from "@/lib/format";
import { CP_FOCUS_WARNING_LIMIT } from "@/lib/validations/cp";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import type { ContestFocusMonitorProps } from "@/types/cp";

const PROBLEM_PATH = /\/cp\/problems\/([0-9a-f-]{36})/;

// Mounted once in the contest layout for participants. Active on every contest page except the waiting room and
// the results page, so moving between problems and the leaderboard inside the site is never counted as leaving.
// The server records only while the contest is live. `live` comes from the layout, which keeps its old value when the
// participant moves between contest pages, so it only decides the banner on the leaderboard, never the recording.
export function ContestFocusMonitor({ live }: ContestFocusMonitorProps) {
  const { t, lang } = useI18n();
  const pathname = usePathname();
  const router = useRouter();
  const enabled = /\/cp(\/|$)/.test(pathname) && !pathname.includes("/cp/waiting") && !pathname.includes("/cp/result");
  const problemId = PROBLEM_PATH.exec(pathname)?.[1] ?? null;

  const { secondsLeft, exited } = useFullscreenReminder();
  const { fullscreen, enterFullscreen } = useFocusMonitor(enabled, problemId, (kind, ms, result, returnedAt) => {
    const duration = ms === null ? null : formatDuration(Math.max(1, Math.round(ms / 1000)), lang);
    if (result?.warned) {
      // The problem page shows the number of warnings, and a new one in its own banner.
      router.refresh();
      if (problemId) {
        announceFocusWarning({ count: result.warnings, away: kind === null || ms === null ? null : { kind, ms, returnedAt } });
        return;
      }
      const reached = result.warnings >= CP_FOCUS_WARNING_LIMIT;
      (reached ? toast.error : toast.warning)(t("cp.focus.warningTitle", { count: result.warnings, limit: CP_FOCUS_WARNING_LIMIT }), {
        description: [
          duration ? t("cp.focus.returned", { duration }) : t("cp.focus.returnedReload"),
          reached ? t("cp.focus.warningReached") : t("cp.focus.warningRule", { limit: CP_FOCUS_WARNING_LIMIT }),
        ].join(" "),
        duration: 15_000,
      });
      return;
    }
    // Short stretches are recorded but are not warnings; leaving fullscreen briefly gets no toast at all, and neither
    // does a stretch the server did not record (the contest is not live).
    if (!result || kind === null || kind === "fullscreen_exit" || duration === null) return;
    toast.info(t("cp.focus.returnedTitle"), { description: t("cp.focus.returned", { duration }) });
  });

  // Problems open only while live and ask in their own slot (warning-count.tsx). The leaderboard is also open during
  // a pause, when there is nothing to stay in fullscreen for.
  if (fullscreen || !enabled || problemId || (!live && pathname.includes("/cp/leaderboard"))) return null;

  return (
    <Alert role={secondsLeft === null ? "alert" : "group"} className="mx-auto mt-6 w-[calc(100%-2rem)] max-w-[70rem]">
      <ShieldAlertIcon />
      <AlertTitle>{t("cp.focus.fullscreenTitle")}</AlertTitle>
      <AlertDescription>
        <p>{t("cp.focus.fullscreenLead")}</p>
        {secondsLeft !== null && (
          <p className="text-foreground font-medium">
            {t(exited ? "cp.contest.leave.returnWithin" : "cp.contest.leave.enterWithin", { time: `0:${String(secondsLeft).padStart(2, "0")}` })}
          </p>
        )}
        <Button size="sm" className="mt-2" onClick={() => void enterFullscreen()}>
          <ExpandIcon />
          {t("cp.focus.fullscreenAction")}
        </Button>
      </AlertDescription>
    </Alert>
  );
}
