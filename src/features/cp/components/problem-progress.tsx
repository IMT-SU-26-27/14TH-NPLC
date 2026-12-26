"use client";

import { use } from "react";
import { formatMegabytes, formatScore, formatSeconds } from "@/lib/format";
import { JudgingContext } from "@/lib/cp/judging-context";
import { useI18n } from "@/hooks/use-i18n";
import { ProblemStatusBadge } from "@/features/cp/components/problem-status-badge";
import { VerdictBadge } from "@/features/cp/components/verdict-badge";
import type { ProblemProgressProps } from "@/types/cp";

// The team's own result on the open problem, under its title.
export function ProblemProgress({ progress }: ProblemProgressProps) {
  const { t, lang } = useI18n();
  const judging = use(JudgingContext);
  const { solved, wrongAttempts, netPoints, points, bestTimeMs, bestMemoryKb } = progress;
  const mono = "font-mono tabular-nums";
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
      {solved ? <VerdictBadge kind="accepted" /> : <ProblemStatusBadge status={{ solved, wrong: wrongAttempts }} />}
      {(netPoints !== null || judging !== null) && (
        <p className="text-muted-foreground text-xs">
          {netPoints !== null && (
            <>
              {t(solved ? "cp.contest.problem.score" : "cp.contest.problem.bestScore")}{" "}
              <span className={mono}>
                {formatScore(netPoints, lang)}/{formatScore(points, lang)}
              </span>
            </>
          )}
          {solved && bestTimeMs !== null && (
            <>
              {` · ${t("cp.contest.problem.best")} `}
              <span className={mono}>
                {formatSeconds(bestTimeMs, lang)} {t("cp.contest.units.seconds")}
              </span>
            </>
          )}
          {solved && bestMemoryKb !== null && (
            <>
              {` · ${t("cp.contest.problem.bestMemory")} `}
              <span className={mono}>
                {formatMegabytes(bestMemoryKb, lang)} {t("cp.contest.units.megabytes")}
              </span>
            </>
          )}
          {judging !== null && `${netPoints !== null ? " · " : ""}${t("cp.contest.problem.judging", { number: judging })}`}
        </p>
      )}
    </div>
  );
}
