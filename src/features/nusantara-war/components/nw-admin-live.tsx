"use client";

import { useRouter } from "next/navigation";
import { useNwLive } from "@/hooks/use-nw-live";
import { NW_ADMIN_SIGNALS } from "@/lib/nusantara-war/signals";
import type { NwAdminLiveProps } from "@/types/nusantara-war";

// Keeps an open admin page current with other admins, the LOs and the round.
export function NwAdminLive({ seen }: NwAdminLiveProps) {
  const router = useRouter();
  useNwLive(NW_ADMIN_SIGNALS, seen, router.refresh);
  return null;
}
