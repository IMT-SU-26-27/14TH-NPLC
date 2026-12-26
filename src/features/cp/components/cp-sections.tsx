import { notFound, redirect } from "next/navigation";
import { CodeIcon } from "lucide-react";
import { requireUser } from "@/lib/data/auth";
import { getContestContext, getCpSessionStatus, getCpTeamResult, getFinalistPicks, getLeaderboard, getOwnWarningCount, getProblemView, getRecentSubmissions, getTeamStanding, listContestProblems, listLeaderboardProblems } from "@/lib/data/cp";
import { getT } from "@/lib/i18n/get-dictionary";
import { localePath } from "@/lib/i18n/config";
import { resolveLang } from "@/lib/i18n/server";
import { uuidSchema } from "@/lib/validations/admin";
import { problemLetter } from "@/lib/cp/problem-letter";
import { languageTimeLimitMs } from "@/lib/cp/time-limit";
import { finalistCutoff } from "@/lib/cp/finalist-cutoff";
import { CP_FINALIST_COUNT } from "@/lib/validations/cp";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { CpContestRefresh } from "@/components/shared/cp-contest-refresh";
import { ContestShell } from "@/features/cp/components/contest-shell";
import { DisqualifiedResult } from "@/features/cp/components/disqualified-result";
import { QualificationResult } from "@/features/cp/components/qualification-result";
import { ContestLiveGuard } from "@/features/cp/components/contest-live-guard";
import { LeaderboardTable } from "@/features/cp/components/leaderboard-table";
import { ProblemList } from "@/features/cp/components/problem-list";
import { ProblemStatement } from "@/features/cp/components/problem-statement";
import { ProblemSwitcher } from "@/features/cp/components/problem-switcher";
import { ProblemWorkspace } from "@/features/cp/components/problem-workspace";
import { TeamStandingSummary } from "@/features/cp/components/team-standing-summary";
import { WaitingRoom } from "@/features/cp/components/waiting-room";
import { WarningCount } from "@/features/cp/components/warning-count";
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

// Screen 3: the team's standing and the round's problems.
export async function ContestHome({ lang }: LangProps) {
  const { user, context, empty } = await loadContext(lang);
  if (!context) return <ContestShell lang={lang} context={null} view="problems">{empty}</ContestShell>;
  const viewer = user.role === "admin" ? "admin" : "participant";
  const [problems, standing] = await Promise.all([
    listContestProblems(context.competitionId, context.registrationId, context.session.round),
    getTeamStanding(context, viewer),
  ]);
  const t = getT(lang);

  return (
    <ContestShell lang={lang} context={context} view="problems">
      {viewer === "participant" && <ContestLiveGuard competitionId={context.competitionId} updatedAt={context.session.status === "live" ? context.session.updated_at : undefined} refreshAt={context.session.leaderboard_frozen_at ? null : context.autoFreezeAt} />}
      <div className="space-y-1">
        <h1 className="font-heading text-2xl font-semibold tracking-tight">{t("cp.contest.list.heading")}</h1>
        <p className="text-muted-foreground max-w-3xl text-sm">{t("cp.problemsLead")}</p>
      </div>
      {standing && <TeamStandingSummary standing={standing} lang={lang} />}
      <ProblemList problems={problems} lang={lang} />
    </ContestShell>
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

// Screen 5. Participants leave it when the contest ends (the proxy), so only admins see the final standings here.
export async function ContestLeaderboard({ lang }: LangProps) {
  const { user, context, empty } = await loadContext(lang);
  if (!context) return <ContestShell lang={lang} context={null} view="leaderboard">{empty}</ContestShell>;
  const { session } = context;
  const viewer = user.role === "admin" ? "admin" : "participant";
  const frozenAt = session.leaderboard_frozen_at;
  // Participants get no standings while frozen (the table shows a blurred placeholder); admins always see live scores.
  const closed = viewer === "participant" && frozenAt !== null;
  const finalStandings = session.status === "ended" && session.round === "preliminary";
  const [rows, problems, picks] = await Promise.all([
    closed ? [] : getLeaderboard(context.competitionId),
    listLeaderboardProblems(context.competitionId, session.round),
    finalStandings ? getFinalistPicks(context.competitionId) : null,
  ]);
  const t = getT(lang);

  return (
    <ContestShell lang={lang} context={context} view="leaderboard">
      <div className="space-y-1">
        <h1 className="font-heading text-2xl font-semibold tracking-tight">
          {t(finalStandings ? "cp.contest.board.finalTitle" : "cp.contest.board.title")}
        </h1>
        <p className="text-muted-foreground text-sm">
          {t("cp.contest.board.order", { round: t(`cp.contest.round.${session.round}`) })}
          {session.status === "live" && !closed && ` ${t("cp.contest.board.live")}`}
        </p>
      </div>
      <LeaderboardTable
        key={frozenAt ?? "live"}
        initialRows={rows}
        problems={problems}
        competitionId={context.competitionId}
        highlightRegistrationId={context.registrationId}
        viewer={viewer}
        updatedAt={viewer === "participant" && session.status === "ended" ? undefined : session.updated_at}
        frozenAt={frozenAt}
        frozenAuto={session.leaderboard_frozen_auto}
        autoFreezeAt={context.autoFreezeAt}
        cutoffAfter={picks && finalistCutoff(rows, picks.disqualifiedIds, CP_FINALIST_COUNT)}
      />
    </ContestShell>
  );
}

// Screens 1 and 2: the problem beside the editor and its results.
export async function ContestProblem({ params }: CpProblemPageProps) {
  const lang = await resolveLang(params);
  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) notFound();

  const { user, context, empty } = await loadContext(lang);
  if (!context) return <ContestShell lang={lang} context={null} view="problem">{empty}</ContestShell>;
  const { registrationId, session } = context;
  const [problem, problems, recent, warnings] = await Promise.all([
    getProblemView(id),
    listContestProblems(context.competitionId, registrationId, session.round),
    registrationId ? getRecentSubmissions(id, registrationId) : [],
    registrationId ? getOwnWarningCount(registrationId) : 0,
  ]);
  if (!problem) {
    // Paused or ended while this page was opening: RLS hides the problem, but it still exists.
    if (user.role !== "admin" && (await getCpSessionStatus(context.competitionId)) !== "live") redirect(localePath(lang, "/cp/waiting"));
    notFound();
  }
  const index = problems.findIndex((p) => p.id === problem.id);
  const letter = index >= 0 ? problemLetter(index) : null;

  return (
    <ContestShell lang={lang} context={context} view="problem">
      {user.role !== "admin" && <ContestLiveGuard competitionId={context.competitionId} updatedAt={session.status === "live" ? session.updated_at : undefined} refreshAt={session.leaderboard_frozen_at ? null : context.autoFreezeAt} />}
      <div className="flex shrink-0 flex-wrap items-center gap-x-6 gap-y-2">
        <ProblemSwitcher problems={problems} currentId={problem.id} lang={lang} />
        <WarningCount count={warnings} lang={lang} />
      </div>
      <ProblemWorkspace
        key={problem.id}
        problemId={problem.id}
        letter={letter}
        team={registrationId ?? user.id}
        statement={<ProblemStatement problem={problem} lang={lang} letter={letter} progress={registrationId ? problems[index] : null} />}
        recent={recent}
        cooldownSeconds={session.submission_cooldown_seconds}
        timeLimitsMs={{
          cpp: languageTimeLimitMs(problem, "cpp"),
          java: languageTimeLimitMs(problem, "java"),
          python: languageTimeLimitMs(problem, "python"),
        }}
      />
    </ContestShell>
  );
}
