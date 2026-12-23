import { notFound, redirect } from "next/navigation";
import { CodeIcon } from "lucide-react";
import { requireUser } from "@/lib/data/auth";
import { getContestContext, getCpSessionStatus, getCpTeamResult, getLeaderboard, getProblemView, getRecentSubmissions, listContestProblems, listLeaderboardProblems } from "@/lib/data/cp";
import { getT } from "@/lib/i18n/get-dictionary";
import { localePath } from "@/lib/i18n/config";
import { resolveLang } from "@/lib/i18n/server";
import { uuidSchema } from "@/lib/validations/admin";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { CpContestRefresh } from "@/components/shared/cp-contest-refresh";
import { ContestHeader } from "@/features/cp/components/contest-header";
import { DisqualifiedResult } from "@/features/cp/components/disqualified-result";
import { QualificationResult } from "@/features/cp/components/qualification-result";
import { ContestLiveGuard } from "@/features/cp/components/contest-live-guard";
import { LeaderboardTable } from "@/features/cp/components/leaderboard-table";
import { ProblemList } from "@/features/cp/components/problem-list";
import { ProblemStatement } from "@/features/cp/components/problem-statement";
import { ProblemWorkspace } from "@/features/cp/components/problem-workspace";
import { WaitingRoom } from "@/features/cp/components/waiting-room";
import type { CpProblemPageProps } from "@/types/cp";
import type { LangProps } from "@/types/i18n";

// The proxy already limits /cp to accepted CP teams (and admins) and to the right contest state.
async function loadContext(lang: LangProps["lang"]) {
  const user = await requireUser("/cp");
  const context = await getContestContext(user.role === "admin");
  const t = getT(lang);
  const empty = (
    <Empty className="border">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <CodeIcon />
        </EmptyMedia>
        <EmptyTitle>{t("dashboard.cpNoticeTitle")}</EmptyTitle>
        <EmptyDescription>{t("dashboard.cpNoticeDescription")}</EmptyDescription>
      </EmptyHeader>
    </Empty>
  );
  return { user, context, empty };
}

export async function ContestHome({ lang }: LangProps) {
  const { user, context, empty } = await loadContext(lang);
  if (!context) return empty;
  const problems = await listContestProblems(context.competitionId, context.registrationId, context.session.round);
  const t = getT(lang);

  return (
    <div className="space-y-6">
      <ContestHeader lang={lang} context={context} />
      {user.role !== "admin" && <ContestLiveGuard competitionId={context.competitionId} updatedAt={context.session.status === "live" ? context.session.updated_at : undefined} refreshAt={context.session.leaderboard_frozen_at ? null : context.autoFreezeAt} />}
      <section className="space-y-3">
        <div className="space-y-1">
          <h2 className="font-heading text-lg font-semibold">{t("cp.problems")}</h2>
          <p className="text-muted-foreground text-sm">{t("cp.problemsLead")}</p>
        </div>
        <ProblemList problems={problems} lang={lang} />
      </section>
    </div>
  );
}

export async function ContestWaiting({ lang }: LangProps) {
  const { context, empty } = await loadContext(lang);
  if (!context) return empty;
  return (
    <WaitingRoom
      competitionId={context.competitionId}
      status={context.session.status}
      updatedAt={context.session.status === "live" ? undefined : context.session.updated_at}
      scheduledStartAt={context.session.scheduled_start_at}
      durationSeconds={context.session.duration_seconds}
      teamName={context.teamName}
    />
  );
}

// Results of the round for the participant's team: disqualified, or (once announced) whether it made the final.
export async function ContestResult({ lang }: LangProps) {
  const { user, context, empty } = await loadContext(lang);
  const result = user.role === "admin" ? null : await getCpTeamResult();
  if (result?.disqualifiedAt) {
    return <DisqualifiedResult lang={lang} teamName={result.teamName} disqualifiedAt={result.disqualifiedAt} reason={result.reason} />;
  }
  if (!result || !context) return empty;
  // Nothing to show any more (announcement hidden, contest started again), or the final is on: the proxy knows where to.
  const qualified = result.qualification === "qualified";
  if (!result.qualification || (qualified && context.session.status === "live")) redirect(localePath(lang, "/cp"));
  return (
    <>
      <CpContestRefresh competitionId={context.competitionId} updatedAt={context.session.updated_at} />
      <QualificationResult lang={lang} teamName={result.teamName} qualified={qualified} />
    </>
  );
}

export async function ContestLeaderboard({ lang }: LangProps) {
  const { user, context, empty } = await loadContext(lang);
  if (!context) return empty;
  const viewer = user.role === "admin" ? "admin" : "participant";
  const frozenAt = context.session.leaderboard_frozen_at;
  // Participants get no standings while frozen (the table shows a blurred placeholder); admins always see live scores.
  const [rows, problems] = await Promise.all([
    viewer === "participant" && frozenAt ? [] : getLeaderboard(context.competitionId),
    listLeaderboardProblems(context.competitionId, context.session.round),
  ]);
  return (
    <LeaderboardTable
      key={frozenAt ?? "live"}
      initialRows={rows}
      problems={problems}
      competitionId={context.competitionId}
      highlightRegistrationId={context.registrationId}
      viewer={viewer}
      updatedAt={viewer === "participant" && context.session.status === "ended" ? undefined : context.session.updated_at}
      frozenAt={frozenAt}
      frozenAuto={context.session.leaderboard_frozen_auto}
      autoFreezeAt={context.autoFreezeAt}
    />
  );
}

export async function ContestProblem({ params }: CpProblemPageProps) {
  const lang = await resolveLang(params);
  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) notFound();

  const { user, context, empty } = await loadContext(lang);
  if (!context) return empty;
  const problem = await getProblemView(id);
  if (!problem) {
    // Paused or ended while this page was opening: RLS hides the problem, but it still exists.
    if (user.role !== "admin" && (await getCpSessionStatus(context.competitionId)) !== "live") redirect(localePath(lang, "/cp/waiting"));
    notFound();
  }
  const recent = context.registrationId ? await getRecentSubmissions(problem.id, context.registrationId) : [];

  return (
    <div className="space-y-6">
      <ContestHeader lang={lang} context={context} showBackToProblems />
      {user.role !== "admin" && <ContestLiveGuard competitionId={context.competitionId} updatedAt={context.session.status === "live" ? context.session.updated_at : undefined} refreshAt={context.session.leaderboard_frozen_at ? null : context.autoFreezeAt} />}
      <ProblemWorkspace
        problemId={problem.id}
        team={context.registrationId ?? user.id}
        statement={<ProblemStatement problem={problem} lang={lang} />}
        recent={recent}
        cooldownSeconds={context.session.submission_cooldown_seconds}
      />
    </div>
  );
}
