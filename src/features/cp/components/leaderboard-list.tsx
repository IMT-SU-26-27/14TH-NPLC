"use client";

import { Fragment } from "react";
import { cn } from "@/lib/utils";
import { formatMegabytes, formatSeconds, formatSignedScore } from "@/lib/format";
import { problemLetter } from "@/lib/cp/problem-letter";
import { problemStatus } from "@/lib/cp/problem-status";
import { useI18n } from "@/hooks/use-i18n";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { LeaderboardCutoff } from "@/features/cp/components/leaderboard-cutoff";
import { LeaderboardProblemCell } from "@/features/cp/components/leaderboard-problem-cell";
import type { LeaderboardListProps } from "@/types/cp";

// The leaderboard on phones: one card per team, with the problem results in a row under the totals.
export function LeaderboardList({ rows, start, problems, highlightRegistrationId, cutoffAfter, className }: LeaderboardListProps) {
  const { t, lang } = useI18n();

  return (
    <ol className={cn("space-y-2", className)}>
      {rows.map((row, i) => {
        const rank = start + i + 1;
        const own = row.registration_id === highlightRegistrationId;
        const score = Number(row.total_points);
        return (
          <Fragment key={row.registration_id}>
            <li>
              <Card size="sm" className={cn(own && "bg-accent ring-primary")}>
                <CardContent className="space-y-2">
                  <div className="flex items-start gap-3">
                    <span className="w-6 shrink-0 font-mono text-base leading-6 font-semibold tabular-nums">{rank}</span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate leading-6 font-medium">{row.team_name}</p>
                      <p className="text-muted-foreground truncate text-xs">{row.school}</p>
                      {own && <Badge className="mt-1">{t("cp.contest.board.yourTeam")}</Badge>}
                    </div>
                    <div className="shrink-0 text-right font-mono tabular-nums">
                      <p className={cn("text-base leading-6 font-semibold", score < 0 && "text-destructive")}>{formatSignedScore(score, lang)}</p>
                      <p className="text-muted-foreground text-xs">
                        {formatSeconds(Number(row.total_runtime_ms), lang)} {t("cp.contest.units.seconds")} ·{" "}
                        {formatMegabytes(Number(row.total_memory_kb), lang)} {t("cp.contest.units.megabytes")}
                      </p>
                    </div>
                  </div>
                  {problems.length > 0 && (
                    <ul className="flex flex-wrap gap-x-[3px] gap-y-1.5">
                      {problems.map((problem, index) => (
                        <li key={problem.id} className="flex flex-col items-center gap-0.5">
                          <span className="text-muted-foreground font-mono text-[11px] leading-3">{problemLetter(index)}</span>
                          <LeaderboardProblemCell status={problemStatus(row.problems, problem.id)} size="sm" />
                        </li>
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>
            </li>
            {rank === cutoffAfter && (
              <li>
                <LeaderboardCutoff count={cutoffAfter} />
              </li>
            )}
          </Fragment>
        );
      })}
    </ol>
  );
}
