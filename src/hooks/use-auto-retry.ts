"use client";

import { useEffect, useRef, useTransition } from "react";
import { serverIsUp } from "@/lib/server-is-up";

// Tries again by itself every 10 to 20 seconds, for a page nobody may be looking after: a big screen, or a phone in a
// pocket during the contest. Not while the last try is still loading: a new one would throw it away, and a slow database
// would never get to finish one. One that has no answer after 40 seconds never will: the whole page is loaded instead.
export function useAutoRetry(retry: () => void) {
  const [pending, startTransition] = useTransition();
  const busy = useRef(false);
  const started = useRef(0);
  useEffect(() => {
    busy.current = pending;
  });

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    let active = true;
    const wait = () => {
      timer = setTimeout(async () => {
        const up = await serverIsUp();
        if (!active) return;
        if (up && !busy.current) {
          started.current = Date.now();
          startTransition(() => retry());
        } else if (up && Date.now() - started.current > 40_000) return location.reload();
        wait();
      }, 10_000 + Math.random() * 10_000);
    };
    wait();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [retry]);
}
