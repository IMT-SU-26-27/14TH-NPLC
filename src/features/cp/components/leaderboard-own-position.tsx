"use client";

import { cn } from "@/lib/utils";
import { formatSignedScore } from "@/lib/format";
import { useI18n } from "@/hooks/use-i18n";
import type { LeaderboardOwnPositionProps } from "@/types/cp";

// Phones: the viewer's own rank and score, pinned to the bottom of the screen whatever page of the list is open.
// The right padding leaves room for the floating judging guide button.
export function LeaderboardOwnPosition({ rank, teamName, score, className }: LeaderboardOwnPositionProps) {
  const { t, lang } = useI18n();
  return (
    <div className={cn("bg-accent border-primary fixed inset-x-0 bottom-0 z-30 flex min-h-[4.75rem] items-center gap-3 border-t-2 py-2 pr-20 pl-4", className)}>
      <span className="font-mono text-2xl font-semibold tabular-nums">{rank}</span>
      <div className="min-w-0 flex-1">
        <p className="text-accent-foreground text-xs font-medium">{t("cp.contest.board.yourPosition")}</p>
        <p className="truncate font-medium">{teamName}</p>
      </div>
      <span className={cn("font-mono text-lg font-semibold tabular-nums", score < 0 && "text-destructive")}>{formatSignedScore(score, lang)}</span>
    </div>
  );
}
