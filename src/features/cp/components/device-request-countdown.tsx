"use client";

import { cn } from "@/lib/utils";
import { formatShortClock } from "@/lib/format";
import { useCountdown } from "@/hooks/use-countdown";
import { useServerClockOffset } from "@/hooks/use-server-clock-offset";
import type { DeviceRequestCountdownProps } from "@/types/team-device";

// Same 60 s as team_device_sync, which is what actually expires the request.
const REQUEST_SECONDS = 60;

// Time left to answer a device request. Screen readers hear it every 10 seconds, not every second.
export function DeviceRequestCountdown({ requestAt, label, className }: DeviceRequestCountdownProps) {
  const offset = useServerClockOffset();
  const deadline = requestAt ? new Date(new Date(requestAt).getTime() + REQUEST_SECONDS * 1000).toISOString() : null;
  const counted = useCountdown(deadline, offset);
  const left = counted === null ? null : Math.min(counted, REQUEST_SECONDS);

  return (
    <>
      <span role="timer" className={cn("font-mono font-semibold tabular-nums", className)}>
        {left === null ? "-:--" : formatShortClock(left)}
      </span>
      <span aria-live="polite" className="sr-only">
        {left === null ? "" : `${label} ${formatShortClock(Math.ceil(left / 10) * 10)}`}
      </span>
    </>
  );
}
