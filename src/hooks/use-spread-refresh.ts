"use client";

import { useCallback, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

const SPREAD_MS = 20_000;

// router.refresh() at a random moment in the next 20 seconds. A freeze reaches every phone in the same second, and 150
// pages refreshing together made an LO wait 12 seconds for a save. Calls while one is waiting count as one.
export function useSpreadRefresh() {
  const router = useRouter();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const cancel = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = undefined;
  }, []);
  useEffect(() => cancel, [cancel]);

  const refresh = useCallback(() => {
    timer.current ??= setTimeout(() => {
      timer.current = undefined;
      router.refresh();
    }, Math.random() * SPREAD_MS);
  }, [router]);

  return { refresh, cancel };
}
