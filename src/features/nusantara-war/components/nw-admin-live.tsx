"use client";

import { useNwLive } from "@/hooks/use-nw-live";
import { useSpreadRefresh } from "@/hooks/use-spread-refresh";
import { NW_ADMIN_SIGNALS } from "@/lib/nusantara-war/signals";
import type { NwAdminLiveProps } from "@/types/nusantara-war";

// Keeps an open admin page current with other admins, the LOs and the round.
export function NwAdminLive({ seen }: NwAdminLiveProps) {
  const { refresh } = useSpreadRefresh(0);
  useNwLive(NW_ADMIN_SIGNALS, seen, refresh);
  return null;
}
