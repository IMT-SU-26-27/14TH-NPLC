"use client";

import { useEffect, useState } from "react";
import { useServerClockOffset } from "@/hooks/use-server-clock-offset";
import type { NwClockRound } from "@/types/nusantara-war";

// Seconds left in a Nusantara War round, ticking every second while it runs. Mirrors private.nw_elapsed: the banked
// offset plus the time since the clock was last started, on the server's clock. Null for a running round until
// mounted, so the server render and the first client render agree.
export function useNwRoundClock(round: NwClockRound): number | null {
  const offsetMs = useServerClockOffset();
  const [now, setNow] = useState<number | null>(null);
  const running = round.status === "running" && round.clock_anchor !== null;

  useEffect(() => {
    if (!running) return;
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const id = setInterval(tick, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, [running]);

  if (round.status === "time_up" || round.status === "converted") return 0;
  if (!running) return Math.max(0, Math.ceil(round.duration_sec - round.clock_offset_sec));
  if (now === null) return null;
  const sinceAnchor = (now + offsetMs - new Date(round.clock_anchor ?? 0).getTime()) / 1000;
  return Math.max(0, Math.ceil(round.duration_sec - round.clock_offset_sec - sinceAnchor));
}
