"use client";

import { useCpSessionRealtime } from "@/hooks/use-cp-session-realtime";
import { useSpreadRefresh } from "@/hooks/use-spread-refresh";
import type { CpContestRefreshProps } from "@/types/registration";

// Renders nothing. Refreshes the page within 20 seconds after the admin starts the contest or changes it afterwards, so
// the "Go to contest" button appears on the dashboard, and the results page lets its teams go, without a reload.
export function CpContestRefresh({ competitionId, updatedAt }: CpContestRefreshProps) {
  const { refresh } = useSpreadRefresh();
  useCpSessionRealtime(competitionId, updatedAt, (status) => {
    if (status !== "scheduled") refresh();
  });
  return null;
}
