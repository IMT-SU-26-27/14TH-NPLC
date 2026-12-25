"use client";

import { useCallback, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { serverIsUp } from "@/lib/server-is-up";

// router.refresh() at a random moment in the next 20 seconds (or spreadMs). A freeze reaches every phone in the same
// second, and 150 pages refreshing together made an LO wait 12 seconds for a save. Calls while one is waiting count as
// one. While the site does not answer, it waits instead.
export function useSpreadRefresh(spreadMs = 20_000) {
  const router = useRouter();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const cancel = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = undefined;
  }, []);
  useEffect(() => cancel, [cancel]);

  const refresh = useCallback(() => {
    const start = (ms: number) => {
      const id = setTimeout(async () => {
        const up = await serverIsUp();
        // Cancelled while asking.
        if (timer.current !== id) return;
        if (up) {
          timer.current = undefined;
          router.refresh();
        } else start(5000 + Math.random() * spreadMs);
      }, ms);
      timer.current = id;
    };
    if (timer.current === undefined) start(Math.random() * spreadMs);
  }, [router, spreadMs]);

  return { refresh, cancel };
}
