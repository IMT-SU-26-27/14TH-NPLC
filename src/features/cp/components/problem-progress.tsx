import { formatMegabytes, formatScore, formatSeconds } from "@/lib/format";
import { getT } from "@/lib/i18n/get-dictionary";
import { ProblemStatusBadge } from "@/features/cp/components/problem-status-badge";
import { VerdictBadge } from "@/features/cp/components/verdict-badge";
import type { ProblemProgressProps } from "@/types/cp";

// The team's own result on the open problem, under its title.
export function ProblemProgress({ progress, lang }: ProblemProgressProps) {
  const t = getT(lang);
  const { solved, wrongAttempts, netPoints, points, bestTimeMs, bestMemoryKb } = progress;
  const mono = "font-mono tabular-nums";
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
      {solved ? <VerdictBadge kind="accepted" /> : <ProblemStatusBadge status={{ solved, wrong: wrongAttempts }} />}
      {netPoints !== null && (
        <p className="text-muted-foreground text-xs">
          {t("cp.contest.problem.score")}{" "}
          <span className={mono}>
            {formatScore(netPoints, lang)}/{formatScore(points, lang)}
          </span>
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
        </p>
      )}
    </div>
  );
}
