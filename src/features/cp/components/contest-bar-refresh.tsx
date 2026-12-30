"use client";

import { useCpSessionRealtime } from "@/hooks/use-cp-session-realtime";
import { useSpreadRefresh } from "@/hooks/use-spread-refresh";
import type { ContestBarRefreshProps } from "@/types/team-device";

// Renders nothing. The device and tab screens mount no contest page, so this keeps their bar in step with the contest
// (paused, resumed, ended).
export function ContestBarRefresh({ competitionId, updatedAt }: ContestBarRefreshProps) {
  const { refresh } = useSpreadRefresh();
  useCpSessionRealtime(competitionId, updatedAt, refresh, "cp-locked-bar");
  return null;
}
