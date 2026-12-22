"use client";

import { Fragment } from "react";
import { cn } from "@/lib/utils";
import { formatMegabytes, formatSeconds, formatSignedScore } from "@/lib/format";
import { problemLetter } from "@/lib/cp/problem-letter";
import { problemStatus } from "@/lib/cp/problem-status";
import { problemTitle } from "@/lib/cp/problem-text";
import { useI18n } from "@/hooks/use-i18n";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { LeaderboardCutoff } from "@/features/cp/components/leaderboard-cutoff";
import { LeaderboardProblemCell } from "@/features/cp/components/leaderboard-problem-cell";
import type { LeaderboardGridProps } from "@/types/cp";

// The standings as a table: rank, team, school, score, total runtime, total memory, then one column per problem.
// "lg" is the 1920 big screen: larger text, 52px rows.
export function LeaderboardGrid({
  rows,
  start,
  problems,
  highlightRegistrationId,
  changedId,
  cutoffAfter = null,
  size = "default",
  className,
}: LeaderboardGridProps) {
  const { t, lang } = useI18n();
  const big = size === "lg";
  const number = "text-right font-mono tabular-nums";

  return (
    <Card className={cn("py-0", className)}>
      <Table className={big ? "text-xl" : undefined}>
        <TableHeader>
          <TableRow>
            <TableHead className={big ? "w-16 pl-6" : "w-12 pl-4"}>{t("cp.contest.board.colRank")}</TableHead>
            <TableHead>{t("cp.contest.board.colTeam")}</TableHead>
            <TableHead className="max-lg:hidden">{t("cp.contest.board.colSchool")}</TableHead>
            <TableHead className="text-right">{t("cp.contest.board.colScore")}</TableHead>
            <TableHead className="text-right whitespace-normal">{t("cp.contest.board.colRuntime")}</TableHead>
            <TableHead className="text-right whitespace-normal">{t("cp.contest.board.colMemory")}</TableHead>
            {problems.map((problem, index) => (
              <TableHead
                key={problem.id}
                className={cn("px-1 text-center font-mono", index === 0 && "pl-3", index === problems.length - 1 && "pr-4")}
                title={problemTitle(problem, lang)}
              >
                <span aria-hidden>{problemLetter(index)}</span>
                <span className="sr-only">
                  {t("cp.contest.switcher.item", { letter: problemLetter(index) })}: {problemTitle(problem, lang)}
                </span>
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row, i) => {
            const rank = start + i + 1;
            const own = row.registration_id === highlightRegistrationId;
            const score = Number(row.total_points);
            return (
              <Fragment key={row.registration_id}>
                <TableRow
                  aria-current={own || undefined}
                  className={cn(
                    big && "h-[52px]",
                    own && "bg-accent hover:bg-accent",
                    row.registration_id === changedId && "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-700",
                  )}
                >
                  <TableCell
                    className={cn("font-mono tabular-nums", big ? "py-0 pl-6" : "pl-4", own && "border-l-primary border-l-[3px]")}
                  >
                    {rank}
                  </TableCell>
                  <TableCell className={cn("font-medium", big ? "max-w-96 py-0" : "max-w-56")}>
                    <span className="flex items-center gap-2">
                      <span className="truncate" title={row.team_name}>
                        {row.team_name}
                      </span>
                      {own && <Badge>{t("cp.contest.board.yourTeam")}</Badge>}
                    </span>
                  </TableCell>
                  <TableCell
                    className={cn("text-muted-foreground truncate max-lg:hidden", big ? "max-w-96 py-0" : "max-w-44")}
                    title={row.school ?? undefined}
                  >
                    {row.school}
                  </TableCell>
                  <TableCell className={cn(number, "font-semibold", big && "py-0", score < 0 && "text-destructive")}>
                    {formatSignedScore(score, lang)}
                  </TableCell>
                  <TableCell className={cn(number, big && "py-0")}>{formatSeconds(Number(row.total_runtime_ms), lang)}</TableCell>
                  <TableCell className={cn(number, big && "py-0")}>{formatMegabytes(Number(row.total_memory_kb), lang)}</TableCell>
                  {problems.map((problem, index) => (
                    <TableCell
                      key={problem.id}
                      className={cn("px-1 text-center", big && "py-0", index === 0 && "pl-3", index === problems.length - 1 && "pr-4")}
                    >
                      <LeaderboardProblemCell status={problemStatus(row.problems, problem.id)} size={size} />
                    </TableCell>
                  ))}
                </TableRow>
                {rank === cutoffAfter && (
                  <TableRow className="hover:bg-transparent">
                    <TableCell colSpan={6 + problems.length} className="px-4">
                      <LeaderboardCutoff count={cutoffAfter} />
                    </TableCell>
                  </TableRow>
                )}
              </Fragment>
            );
          })}
        </TableBody>
      </Table>
    </Card>
  );
}
