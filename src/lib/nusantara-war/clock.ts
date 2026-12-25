import type { NwClock, NwClockRound } from "@/types/nusantara-war";

// The clock a nw_* function returned, in the shape useNwRoundClock counts from: elapsed was measured at server_now.
export function clockRound(clock: Exclude<NwClock, { round: null }>): NwClockRound {
  return {
    status: clock.status,
    duration_sec: clock.duration,
    clock_offset_sec: clock.elapsed,
    clock_anchor: clock.status === "running" ? clock.server_now : null,
  };
}
