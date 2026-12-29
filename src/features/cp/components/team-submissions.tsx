import { redirect } from "next/navigation";
import { HistoryIcon } from "lucide-react";
import { requireUser } from "@/lib/data/auth";
import { getContestContext, listTeamSubmissions } from "@/lib/data/cp";
import { localePath } from "@/lib/i18n/config";
import { getT } from "@/lib/i18n/get-dictionary";
import { Card, CardContent } from "@/components/ui/card";
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { CpContestRefresh } from "@/components/shared/cp-contest-refresh";
import { ResultHeading } from "@/features/cp/components/result-heading";
import { TeamSubmissionList } from "@/features/cp/components/team-submission-list";
import { TeamSubmissionTable } from "@/features/cp/components/team-submission-table";
import type { LangProps } from "@/types/i18n";

// Everything the team submitted, open once the round has ended: the totals, then one block per round, newest first.
export async function TeamSubmissions({ lang }: LangProps) {
  await requireUser("/cp");
  const context = await getContestContext(false);
  // Admins have /admin/cp/submissions.
  if (!context?.registrationId) redirect(localePath(lang, "/cp"));
  const submissions = await listTeamSubmissions(context.competitionId, context.registrationId);
  const t = getT(lang);

  // A problem counts once, however often it was sent. already_solved marks a repeat of an accepted one.
  const problems = new Set(submissions.map((s) => s.problem?.id).filter(Boolean));
  const accepted = new Set(submissions.filter((s) => s.verdict === "accepted").map((s) => s.problem?.id).filter(Boolean));
  const totals = [
    { label: t("cp.afterContest.totalSubmits"), value: submissions.length },
    { label: t("cp.afterContest.totalProblems"), value: problems.size },
    { label: t("cp.afterContest.totalAccepted"), value: accepted.size },
  ];
  // Newest first already, so the final's block (if any) comes before the preliminary's.
  const rounds = [...Map.groupBy(submissions, (s) => s.problem?.round ?? context.session.round)];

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
        <>
          <Card className="py-0">
            <CardContent className="px-0">
              <dl className="bg-border grid grid-cols-3 gap-px">
                {totals.map((total) => (
                  <div key={total.label} className="bg-card flex flex-col justify-between gap-1 p-4">
                    <dt className="text-muted-foreground text-xs font-medium">{total.label}</dt>
                    <dd className="font-mono text-2xl font-semibold tabular-nums">{total.value}</dd>
                  </div>
                ))}
              </dl>
            </CardContent>
          </Card>
          {rounds.map(([round, list]) => (
            <section key={round} className="space-y-3">
              {rounds.length > 1 && <h2 className="font-heading text-lg font-semibold">{t(`cp.contest.round.${round}`)}</h2>}
              <Card className="py-0">
                <TeamSubmissionTable submissions={list} lang={lang} />
                <TeamSubmissionList submissions={list} lang={lang} />
              </Card>
            </section>
          ))}
        </>
      )}
    </>
  );
}
