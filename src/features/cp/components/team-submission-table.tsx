import { submissionOutcome } from "@/lib/cp/outcome";
import { problemTitle } from "@/lib/cp/problem-text";
import { formatMegabytes, formatSeconds, formatWibClock } from "@/lib/format";
import { getT } from "@/lib/i18n/get-dictionary";
import { isJudgeFailure } from "@/lib/judge0/verdict";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ScoreDelta } from "@/features/cp/components/score-delta";
import { VerdictBadge } from "@/features/cp/components/verdict-badge";
import type { TeamSubmissionRowsProps } from "@/types/cp";

// The submission history from tablet width up.
export function TeamSubmissionTable({ submissions, lang }: TeamSubmissionRowsProps) {
  const t = getT(lang);
  const head = "text-muted-foreground text-xs font-medium";
  const number = "text-right font-mono tabular-nums";

  return (
    <div className="max-md:hidden">
      <Table aria-label={t("cp.afterContest.historyTitle")}>
        <TableHeader className="bg-muted/50">
          <TableRow>
            <TableHead className={`${head} pl-4`}>{t("cp.statement")}</TableHead>
            <TableHead className={head}>{t("cp.contest.panel.historyVerdict")}</TableHead>
            <TableHead className={`${head} text-right`}>{t("cp.contest.panel.historyScore")}</TableHead>
            <TableHead className={head}>{t("cp.contest.panel.historyTime")}</TableHead>
            <TableHead className={head}>{t("cp.contest.panel.historyLanguage")}</TableHead>
            <TableHead className={`${head} text-right`}>{t("cp.afterContest.runtime")}</TableHead>
            <TableHead className={`${head} pr-4 text-right`}>{t("cp.afterContest.memory")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {submissions.map((s) => (
            <TableRow key={s.id}>
              <TableCell className="pl-4">
                <span className="flex items-center gap-2.5">
                  <span className="bg-accent text-accent-foreground font-heading flex size-7 shrink-0 items-center justify-center rounded-md text-sm font-semibold">
                    {s.problem?.letter ?? "–"}
                  </span>
                  <span className="max-w-64 truncate font-medium">{s.problem && problemTitle(s.problem, lang)}</span>
                </span>
              </TableCell>
              <TableCell>
                <VerdictBadge kind={submissionOutcome(s.verdict, s.already_solved)} />
              </TableCell>
              <TableCell className={number}>
                <ScoreDelta score={isJudgeFailure(s.verdict) ? null : Number(s.score)} />
              </TableCell>
              <TableCell className="font-mono tabular-nums">{formatWibClock(s.created_at, lang)}</TableCell>
              <TableCell>{t(`cp.contest.code.languages.${s.language}`)}</TableCell>
              <TableCell className={number}>{s.max_time_ms === null ? "–" : formatSeconds(s.max_time_ms, lang)}</TableCell>
              <TableCell className={`${number} pr-4`}>
                {s.max_memory_kb === null ? "–" : formatMegabytes(s.max_memory_kb, lang)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
