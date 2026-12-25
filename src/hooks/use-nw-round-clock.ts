"use client";

import { useEffect, useState } from "react";
import { useServerClockOffset } from "@/hooks/use-server-clock-offset";
import type { NwClockRound } from "@/types/nusantara-war";

// Seconds left in a Nusantara War round, ticking every second while it runs. Mirrors private.nw_elapsed: the banked
// offset plus the time since the clock was last started, on the server's clock. Null for a running round until
// mounted, so the server render and the first client render agree. serverNow: the server's time when it sent this round,
// used for a device with a wrong clock until (or in case) the server's clock cannot be measured.
export function useNwRoundClock(round: NwClockRound, serverNow?: string): number | null {
  const [time, setTime] = useState<{ now: number; ahead: number; from?: string } | null>(null);
  const offsetMs = useServerClockOffset(time?.ahead);
  const running = round.status === "running" && round.clock_anchor !== null;

  useEffect(() => {
    if (!running) return;
    const ahead = serverNow ? new Date(serverNow).getTime() - Date.now() : 0;
    // The first estimate for a serverNow stays: back on a page kept in memory, a new one would count the time away too.
    const tick = () => setTime((old) => ({ now: Date.now(), ahead: old && old.from === serverNow ? old.ahead : ahead, from: serverNow }));
    const first = setTimeout(tick, 0);
    const id = setInterval(tick, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, [running, serverNow]);

  if (round.status === "time_up" || round.status === "converted") return 0;
  if (!running) return Math.max(0, Math.ceil(round.duration_sec - round.clock_offset_sec));
  if (time === null) return null;
  const sinceAnchor = Math.max(0, time.now + offsetMs - new Date(round.clock_anchor ?? 0).getTime()) / 1000;
  return Math.max(0, Math.ceil(round.duration_sec - round.clock_offset_sec - sinceAnchor));
}
