"use client";

import { useEffect } from "react";
import { setContestClosed } from "@/lib/cp/contest-closed";
import { serverClockOffset } from "@/lib/cp/server-clock";

// Closes Run and Submit on this page when the contest time runs out, by the server's clock. Opens them again when the
// end moves or the page is left. One timer instead of a countdown, so the editor does not render every second.
export function useContestEnd(endsAt: string | null) {
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let active = true;
    void serverClockOffset().then((offset) => {
      if (!active || !endsAt) return;
      timer = setTimeout(() => setContestClosed("timeUp"), Math.max(0, new Date(endsAt).getTime() - Date.now() - (offset ?? 0)));
    });
    return () => {
      active = false;
      clearTimeout(timer);
      setContestClosed(null);
    };
  }, [endsAt]);
}
