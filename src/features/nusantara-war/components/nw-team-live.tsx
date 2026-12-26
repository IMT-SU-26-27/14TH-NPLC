"use client";

import { useNwLive } from "@/hooks/use-nw-live";
import { useRefreshOnFocus } from "@/hooks/use-refresh-on-focus";
import { useSpreadRefresh } from "@/hooks/use-spread-refresh";
import type { NwTeamLiveProps } from "@/types/nusantara-war";

// Keeps a team's page current. A round change reaches every phone at once, so they reload spread over 12 seconds.
export function NwTeamLive({ registrationId, seen }: NwTeamLiveProps) {
  const { refresh } = useSpreadRefresh(12_000, true);
  // A phone that slept: its realtime connection takes about a minute to come back.
  useRefreshOnFocus();
  useNwLive(["game", registrationId], seen, refresh);
  return null;
}
