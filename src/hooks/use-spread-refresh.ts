"use client";

import { useCallback, useEffect, useRef, useTransition } from "react";
import { useRouter } from "next/navigation";
import { serverIsUp } from "@/lib/server-is-up";

// router.refresh() at a random moment in the next 20 seconds (or spreadMs). A freeze reaches every phone in the same
// second, and 150 pages refreshing together made an LO wait 12 seconds for a save. Calls while one is waiting count as
// one. While the site does not answer, it waits instead, and while the last refresh is still loading too: a new one
// would throw it away, and with answers slower than the signals a big screen never showed any.
// reloadStuck: a request that never gets an answer blocks every later refresh, so the whole page is loaded instead. Only
// for pages where nothing typed can be lost.
export function useSpreadRefresh(spreadMs = 20_000, reloadStuck = false) {
  const router = useRouter();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [pending, startTransition] = useTransition();
  const busy = useRef(false);
  const started = useRef(0);
  useEffect(() => {
    busy.current = pending;
  });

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
        if (up && !busy.current) {
          timer.current = undefined;
          started.current = Date.now();
          startTransition(() => router.refresh());
        } else if (up && reloadStuck && Date.now() - started.current > 40_000) location.reload();
        else start((up ? 1000 : 5000) + Math.random() * spreadMs);
      }, ms);
      timer.current = id;
    };
    if (timer.current === undefined) start(Math.random() * spreadMs);
  }, [router, spreadMs, reloadStuck]);

  return { refresh, cancel };
}
