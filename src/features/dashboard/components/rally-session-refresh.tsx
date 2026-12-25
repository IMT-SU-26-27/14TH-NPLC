"use client";

import { useRallySessionRealtime } from "@/hooks/use-rally-session-realtime";
import { useSpreadRefresh } from "@/hooks/use-spread-refresh";
import type { RallySessionRefreshProps } from "@/types/registration";

// Renders nothing. When the admin opens or closes the Rally session, refreshes the dashboard so the team QR and the
// leaderboard button appear (or go) without a reload, within 20 seconds.
export function RallySessionRefresh({ competitionId, status }: RallySessionRefreshProps) {
  const { refresh } = useSpreadRefresh();
  useRallySessionRealtime(competitionId, (session) => {
    if (session.status !== status) refresh();
  });
  return null;
}
