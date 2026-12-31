import { submissionOutcome } from "@/lib/cp/outcome";
import { problemTitle } from "@/lib/cp/problem-text";
import { formatMegabytes, formatSeconds, formatWibClock } from "@/lib/format";
import { getT } from "@/lib/i18n/get-dictionary";
import { isJudgeFailure } from "@/lib/judge0/verdict";
import { ScoreDelta } from "@/features/cp/components/score-delta";
import { VerdictBadge } from "@/features/cp/components/verdict-badge";
import type { TeamSubmissionRowsProps } from "@/types/cp";

// The submission history on phones: the table's seven columns would have to be scrolled sideways.
export function TeamSubmissionList({ submissions, lang }: TeamSubmissionRowsProps) {
  const t = getT(lang);

  return (
    <ul aria-label={t("cp.afterContest.historyTitle")} className="divide-border divide-y md:hidden">
      {submissions.map((s) => (
        <li key={s.id} className="flex items-start gap-3 p-3">
          <span className="bg-accent text-accent-foreground font-heading flex size-7 shrink-0 items-center justify-center rounded-md text-sm font-semibold">
            {s.problem?.letter ?? "–"}
          </span>
          <div className="min-w-0 flex-1 space-y-1.5">
            <p className="truncate text-sm font-medium">{s.problem ? problemTitle(s.problem, lang) : "–"}</p>
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <VerdictBadge kind={submissionOutcome(s.verdict, s.already_solved)} />
              <ScoreDelta score={isJudgeFailure(s.verdict) ? null : Number(s.score)} />
            </div>
            <p className="text-muted-foreground font-mono text-xs tabular-nums">
              {[
                formatWibClock(s.created_at, lang),
                t(`cp.contest.code.languages.${s.language}`),
                s.max_time_ms === null ? null : `${formatSeconds(s.max_time_ms, lang)} ${t("cp.contest.units.seconds")}`,
                s.max_memory_kb === null ? null : `${formatMegabytes(s.max_memory_kb, lang)} ${t("cp.contest.units.megabytes")}`,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}
