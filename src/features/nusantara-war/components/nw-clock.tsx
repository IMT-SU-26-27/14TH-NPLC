"use client";

import { cn } from "@/lib/utils";
import { formatClock } from "@/lib/format";
import { clockRound } from "@/lib/nusantara-war/clock";
import { useI18n } from "@/hooks/use-i18n";
import { useNwRoundClock } from "@/hooks/use-nw-round-clock";
import { NwRoundStatusBadge } from "@/features/nusantara-war/components/nw-round-status-badge";
import type { NwClockProps } from "@/types/nusantara-war";

const IDLE = { status: "pending", duration_sec: 0, clock_offset_sec: 0, clock_anchor: null } as const;

// Round, status and time left, for every screen of the game.
export function NwClock({ clock, size = "default" }: NwClockProps) {
  const { t } = useI18n();
  const left = useNwRoundClock(clock.round === null ? IDLE : clockRound(clock), clock.server_now);
  const big = size === "lg";

  return (
    <div className={cn("flex items-center", big ? "gap-8" : "justify-between gap-3")}>
      <div className="flex items-center gap-2">
        <span className={cn("font-medium", big && "text-2xl")}>
          {clock.round === null ? t("nw.clock.idle") : t("nw.admin.round.title", { round: clock.round, total: clock.round_count })}
        </span>
        <span className={cn(big && "origin-left scale-150 pr-12")}>
          <NwRoundStatusBadge status={left === 0 && clock.status === "running" ? "time_up" : clock.status} />
        </span>
      </div>
      {clock.round !== null && (
        <span role="timer" aria-label={t("nw.admin.round.left")} className={cn("font-mono font-medium tabular-nums", big ? "text-6xl" : "text-xl")}>
          {left === null ? "--:--:--" : formatClock(left)}
        </span>
      )}
    </div>
  );
}
