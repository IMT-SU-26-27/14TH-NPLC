"use client";

import { useSyncExternalStore } from "react";
import { getContestClosed, subscribeContestClosed } from "@/lib/cp/contest-closed";

export function useContestClosed() {
  return useSyncExternalStore(subscribeContestClosed, getContestClosed, () => null);
}
