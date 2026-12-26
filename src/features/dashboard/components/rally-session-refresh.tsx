"use client";

import { useRef } from "react";
import { useRallySessionRealtime } from "@/hooks/use-rally-session-realtime";
import { useSpreadRefresh } from "@/hooks/use-spread-refresh";
import type { RallySessionRefreshProps } from "@/types/registration";

// Renders nothing. When the admin opens or closes the Rally session, refreshes the dashboard so the team QR and the
// leaderboard button appear (or go) without a reload, within 20 seconds.
export function RallySessionRefresh({ competitionId, status }: RallySessionRefreshProps) {
  const { refresh } = useSpreadRefresh();
  // Closed and opened again while a refresh loads: the screen still says open, but the answer on its way says closed.
  const heard = useRef(status);
  useRallySessionRealtime(competitionId, (session) => {
    if (session.status !== status || session.status !== heard.current) refresh();
    heard.current = session.status;
  });
  return null;
}
