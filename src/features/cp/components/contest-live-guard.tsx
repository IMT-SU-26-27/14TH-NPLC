"use client";

import { toast } from "sonner";
import { useCpSessionRealtime } from "@/hooks/use-cp-session-realtime";
import { useI18n } from "@/hooks/use-i18n";
import { useRefreshAt } from "@/hooks/use-refresh-at";
import { useSpreadRefresh } from "@/hooks/use-spread-refresh";
import type { ContestStatusProps } from "@/types/cp";

// Renders nothing; sends everyone back to the waiting room the moment the admin pauses, ends or resets the contest.
// Any other session change (a leaderboard freeze or unfreeze) re-renders the page, so the contest bar and the
// team's score switch to the snapshot within 20 seconds. Editor drafts are kept in localStorage (use-code-editor).
export function ContestLiveGuard({ competitionId, updatedAt, refreshAt }: ContestStatusProps) {
  const { t, href } = useI18n();
  const { refresh } = useSpreadRefresh();

  useCpSessionRealtime(competitionId, updatedAt, (status) => {
    if (status !== "live") {
      toast.info(t(status === "paused" ? "cp.waiting.pausedToast" : "cp.waiting.endedToast"));
      // Full page load so the proxy re-checks the contest status instead of a cached route.
      window.location.replace(href("/cp/waiting"));
    } else refresh();
  });

  // The automatic cut-off has no admin action behind it, so reload at that time as the leaderboard page does.
  useRefreshAt(refreshAt, refresh);

  return null;
}
