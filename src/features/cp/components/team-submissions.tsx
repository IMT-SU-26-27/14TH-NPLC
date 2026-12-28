import { redirect } from "next/navigation";
import { HistoryIcon } from "lucide-react";
import { requireUser } from "@/lib/data/auth";
import { getContestContext, listTeamSubmissions } from "@/lib/data/cp";
import { submissionOutcome } from "@/lib/cp/outcome";
import { problemTitle } from "@/lib/cp/problem-text";
import { formatMegabytes, formatSeconds, formatWibTime } from "@/lib/format";
import { localePath } from "@/lib/i18n/config";
import { getT } from "@/lib/i18n/get-dictionary";
import { isJudgeFailure } from "@/lib/judge0/verdict";
import { Card } from "@/components/ui/card";
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { CpContestRefresh } from "@/components/shared/cp-contest-refresh";
import { ResultHeading } from "@/features/cp/components/result-heading";
import { ScoreDelta } from "@/features/cp/components/score-delta";
import { VerdictBadge } from "@/features/cp/components/verdict-badge";
import type { LangProps } from "@/types/i18n";

// Everything the team submitted, open once the round has ended. Plain version with the real data; the screens team
// designs it.
export async function TeamSubmissions({ lang }: LangProps) {
  await requireUser("/cp");
  const context = await getContestContext(false);
  // Admins have /admin/cp/submissions.
  if (!context?.registrationId) redirect(localePath(lang, "/cp"));
  const submissions = await listTeamSubmissions(context.competitionId, context.registrationId);
  const t = getT(lang);
  const showRound = submissions.some((s) => s.problem?.round === "final");
  const number = "text-right font-mono tabular-nums";

  return (
    <>
      <CpContestRefresh competitionId={context.competitionId} updatedAt={context.session.updated_at} />
      <ResultHeading lang={lang} title={t("cp.afterContest.historyTitle")} lead={t("cp.afterContest.historyLead")} />
      {submissions.length === 0 ? (
        <Empty className="bg-card border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <HistoryIcon />
            </EmptyMedia>
            <EmptyTitle>{t("cp.afterContest.historyEmpty")}</EmptyTitle>
          </EmptyHeader>
        </Empty>
      ) : (
        <Card className="py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-4">{t("cp.contest.panel.historyTime")}</TableHead>
                <TableHead>{t("cp.statement")}</TableHead>
                <TableHead>{t("cp.contest.panel.historyVerdict")}</TableHead>
                <TableHead className="text-right">{t("cp.contest.panel.historyScore")}</TableHead>
                <TableHead>{t("cp.contest.panel.historyLanguage")}</TableHead>
                <TableHead className="text-right">{t("cp.contest.panel.historyRuntime")}</TableHead>
                <TableHead className="pr-4 text-right">{t("cp.contest.panel.historyMemory")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {submissions.map((s) => (
                <TableRow key={s.id}>
                  <TableCell className="pl-4 font-mono tabular-nums">{formatWibTime(s.created_at, lang)}</TableCell>
                  <TableCell className="max-w-64 truncate">
                    {s.problem ? s.problem.letter : "–"}
                    {s.problem && <span className="max-sm:sr-only">. {problemTitle(s.problem, lang)}</span>}
                    {showRound && s.problem && (
                      <span className="text-muted-foreground"> · {t(`cp.contest.round.${s.problem.round}`)}</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <VerdictBadge kind={submissionOutcome(s.verdict, s.already_solved)} />
                  </TableCell>
                  <TableCell className={number}>
                    <ScoreDelta score={isJudgeFailure(s.verdict) ? null : Number(s.score)} />
                  </TableCell>
                  <TableCell>{t(`cp.languages.${s.language}`)}</TableCell>
                  <TableCell className={number}>{s.max_time_ms === null ? "–" : formatSeconds(s.max_time_ms, lang)}</TableCell>
                  <TableCell className={`${number} pr-4`}>
                    {s.max_memory_kb === null ? "–" : formatMegabytes(s.max_memory_kb, lang)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </>
  );
}
