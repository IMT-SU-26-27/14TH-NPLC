"use client";

import { useRouter } from "next/navigation";
import { useCpSessionRealtime } from "@/hooks/use-cp-session-realtime";
import type { CpContestRefreshProps } from "@/types/registration";

// Renders nothing. Refreshes the page as soon as the admin starts the contest or changes it afterwards, so the "Go to
// contest" button appears on the dashboard, and the results page lets its teams go, without a reload.
export function CpContestRefresh({ competitionId, updatedAt }: CpContestRefreshProps) {
  const router = useRouter();
  useCpSessionRealtime(competitionId, updatedAt, (status) => {
    if (status !== "scheduled") router.refresh();
  });
  return null;
}
