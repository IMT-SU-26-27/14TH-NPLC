"use client";

import { useCallback, useEffect, useRef, useTransition } from "react";
import { useRouter } from "next/navigation";
import { serverIsUp } from "@/lib/server-is-up";

// router.refresh() at a random moment in the next 20 seconds (or spreadMs). A freeze reaches every phone in the same
// second, and 150 pages refreshing together made an LO wait 12 seconds for a save. Calls while one is waiting count as
// one. While the site does not answer, it waits instead, and while the last refresh is still loading too: a new one
// would throw it away, and with answers slower than the signals a big screen never showed any.
// A refresh without an answer after a minute never gets one, and until then every link on the page is dead too. With
// reloadStuck the whole page is loaded then, only for pages where nothing typed can be lost. Others may start a new one.
export function useSpreadRefresh(spreadMs = 20_000, reloadStuck = false) {
  const router = useRouter();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [pending, startTransition] = useTransition();
  const busy = useRef(false);
  useEffect(() => {
    busy.current = pending;
    if (!pending) return;
    const id = setInterval(async () => {
      if (!reloadStuck) busy.current = false;
      else if (await serverIsUp()) location.reload();
    }, 60_000);
    return () => clearInterval(id);
  }, [pending, reloadStuck]);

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
          busy.current = true;
          startTransition(() => router.refresh());
        } else start((up ? 1000 : 5000) + Math.random() * spreadMs);
      }, ms);
      timer.current = id;
    };
    if (timer.current === undefined) start(Math.random() * spreadMs);
  }, [router, spreadMs]);

  return { refresh, cancel };
}
