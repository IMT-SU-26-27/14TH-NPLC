"use client";

import { useEffect } from "react";
import { serverIsUp } from "@/lib/server-is-up";

// Tries again by itself every 10 to 20 seconds, for a page nobody may be looking after: a big screen, or a phone in a
// pocket during the contest.
export function useAutoRetry(retry: () => void) {
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    let active = true;
    const wait = () => {
      timer = setTimeout(async () => {
        const up = await serverIsUp();
        if (!active) return;
        if (up) retry();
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
