import "server-only";
import { cache } from "react";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/data/auth";
import { searchPattern } from "@/lib/search-pattern";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { CompetitionOption } from "@/types/admin";
import { problemLetter } from "@/lib/cp/problem-letter";
import { TEST_CASE_INLINE_MAX_CHARS } from "@/lib/upload-limits";
import type {
  AdminContest,
  AdminProblemDetail,
  AdminSubmissionDetail,
  AdminSubmissionList,
  ProblemOption,
  SubmissionFilters,
  ContestContext,
  ContestProblemListItem,
  CpRound,
  CpTeamResult,
  CpSessionStatus,
  FinishedProblem,
  FocusEventRow,
  FocusFilters,
  FocusSummaryRow,
  LeaderboardProblem,
  LeaderboardRow,
  PreliminaryStanding,
  ProblemView,
  RecentSubmission,
  TeamStanding,
  TeamSubmission,
  TeamWarningStatus,
} from "@/types/cp";

// The contest state of one CP competition, for the dashboard's contest button. Null when there is no session yet.
export async function getCpSessionStatus(competitionId: string): Promise<CpSessionStatus | null> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.from("cp_sessions").select("status").eq("competition_id", competitionId).maybeSingle().throwOnError();
  return data?.status ?? null;
}

// The CP competition of the participant's accepted team and its contest state; null without one.
export async function getOwnCpAccess() {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.rpc("cp_access").throwOnError();
  return data?.[0] ?? null;
}

export async function countTeamMembers(registrationId: string): Promise<number> {
  const supabase = await createSupabaseServerClient();
  const { count } = await supabase
    .from("registration_members")
    .select("id", { count: "exact", head: true })
    .eq("registration_id", registrationId)
    .throwOnError();
  return count ?? 0;
}

// The CP competition the signed-in user plays in (participants), or the first CP competition (admins).
// RLS keeps participants to their own accepted team and its competition. Cached per request: the layout's access gate
// and the page both read it.
export const getContestContext = cache(async (isAdmin: boolean): Promise<ContestContext | null> => {
  const supabase = await createSupabaseServerClient();

  let competitionId: string | null = null;
  let registrationId: string | null = null;
  let teamName: string | null = null;

  if (!isAdmin) {
    const { data: access } = await supabase.rpc("cp_access").throwOnError();
    const row = access?.find((r) => r.session_status === "live") ?? access?.[0];
    if (!row) return null;
    competitionId = row.competition_id;
    registrationId = row.registration_id;
    const { data: team } = await supabase.from("registrations").select("team_name").eq("id", row.registration_id).maybeSingle().throwOnError();
    teamName = team?.team_name ?? null;
  } else {
    const { data } = await supabase
      .from("competitions")
      .select("id")
      .eq("type", "competitive_programming")
      .order("created_at")
      .limit(1)
      .maybeSingle().throwOnError();
    competitionId = data?.id ?? null;
  }
  if (!competitionId) return null;

  // Closes the participants' leaderboard for the last 15 minutes if that time has come (before the session is read).
  const { data: autoFreezeAt } = await supabase.rpc("cp_leaderboard_freeze_check", { p_competition_id: competitionId });
  const { data: session } = await supabase.from("cp_sessions").select("*").eq("competition_id", competitionId).maybeSingle().throwOnError();
  if (!session) return null;

  return { competitionId, registrationId, teamName, session, autoFreezeAt: autoFreezeAt ?? null };
});

// The participant's own CP team (RLS: own registration only). Null for admins and teams outside CP.
export async function getCpTeamResult(): Promise<CpTeamResult | null> {
  const supabase = await createSupabaseServerClient();
  const { data: access } = await supabase.rpc("cp_access").throwOnError();
  const ids = (access ?? []).map((row) => row.registration_id);
  if (ids.length === 0) return null;
  const [{ data: session }, { data }] = await Promise.all([
    supabase.from("cp_sessions").select("finalists_announced_at, round").eq("competition_id", access![0].competition_id).maybeSingle().throwOnError(),
    supabase
    .from("registrations")
    .select("team_name, disqualified_at, disqualification_reason")
    .in("id", ids)
    .order("disqualified_at", { ascending: false, nullsFirst: false })
    .limit(1)
    .maybeSingle().throwOnError(),
  ]);
  if (!data) return null;
  const known = !!session?.finalists_announced_at || session?.round === "final";
  return {
    teamName: data.team_name,
    disqualifiedAt: data.disqualified_at,
    reason: data.disqualification_reason,
    qualification: known ? (access!.some((row) => row.is_finalist) ? "qualified" : "notQualified") : null,
  };
}

// Only the problems of the session's current round (participants are also limited by RLS).
export async function listContestProblems(
  competitionId: string,
  registrationId: string | null,
  round: CpRound,
): Promise<ContestProblemListItem[]> {
  const supabase = await createSupabaseServerClient();
  const [{ data: problems }, { data: scores }] = await Promise.all([
    supabase
      .from("cp_problems")
      .select("id, level, difficulty, title, title_en, points")
      .eq("competition_id", competitionId)
      .eq("round", round)
      .eq("is_published", true)
      .order("level").throwOnError(),
    registrationId
      ? supabase
          .from("cp_problem_scores")
          .select("problem_id, points, solved, wrong_attempts, best_time_ms, best_memory_kb")
          .eq("registration_id", registrationId).throwOnError()
      : Promise.resolve({
          data: [] as {
            problem_id: string;
            points: number;
            solved: boolean;
            wrong_attempts: number;
            best_time_ms: number | null;
            best_memory_kb: number | null;
          }[],
        }),
  ]);
  const byProblem = new Map((scores ?? []).map((s) => [s.problem_id, s]));
  return (problems ?? []).map((p) => {
    const score = byProblem.get(p.id);
    return {
      ...p,
      netPoints: score ? Number(score.points) : null,
      wrongAttempts: score?.wrong_attempts ?? 0,
      bestTimeMs: score?.best_time_ms ?? null,
      bestMemoryKb: score?.best_memory_kb ?? null,
      solved: score?.solved ?? false,
    };
  });
}

// Participants only see published problems while the contest is live (RLS), and only sample tests.
export async function getProblemView(problemId: string): Promise<ProblemView | null> {
  const supabase = await createSupabaseServerClient();
  const { data: problem } = await supabase
    .from("cp_problems")
    .select("id, competition_id, level, difficulty, title, statement, input_format, output_format, constraints, title_en, statement_en, input_format_en, output_format_en, constraints_en, time_limit_ms, memory_limit_kb, time_limits_ms, memory_limits_kb, points")
    .eq("id", problemId)
    .maybeSingle().throwOnError();
  if (!problem) return null;

  const { data: samples } = await supabase
    .from("cp_test_cases")
    .select("id, ordinal, input, expected_output")
    .eq("problem_id", problemId)
    .eq("is_sample", true)
    .order("ordinal").throwOnError();

  return { ...problem, samples: samples ?? [] };
}

// The team's last 10 submissions on a problem, newest first, numbered from the team's first one ("Submit #n").
export async function getRecentSubmissions(problemId: string, registrationId: string): Promise<RecentSubmission[]> {
  const supabase = await createSupabaseServerClient();
  const { data, count } = await supabase
    .from("cp_submissions")
    .select("id, language, verdict, already_solved, passed, total, score, max_time_ms, max_memory_kb, created_at", { count: "exact" })
    .eq("problem_id", problemId)
    .eq("registration_id", registrationId)
    .order("created_at", { ascending: false })
    .limit(10).throwOnError();
  const total = count ?? data?.length ?? 0;
  return (data ?? []).map((row, i) => ({ ...row, number: total - i }));
}

// The team's own warnings for leaving the contest page. RLS lets only admins read the events, so this uses the service
// role: pass only the registration id from getContestContext, which is the signed-in participant's own team.
export async function getOwnWarningCount(registrationId: string): Promise<number> {
  const { data } = await createSupabaseAdminClient().rpc("cp_team_warnings", { p_registration_id: registrationId }).throwOnError();
  return data ?? 0;
}

// The team's score, totals and rank for the problem list summary. While the leaderboard is closed, participants can
// read only their own line of the snapshot: the score is the one at the moment it closed, and there is no rank.
export async function getTeamStanding(context: ContestContext, viewer: "admin" | "participant"): Promise<TeamStanding | null> {
  if (!context.registrationId) return null;
  const frozen = viewer === "participant" && context.session.leaderboard_frozen_at !== null;
  const rows = await getLeaderboard(context.competitionId, frozen ? "snapshot" : "live");
  const index = rows.findIndex((row) => row.registration_id === context.registrationId);
  const own = index >= 0 ? rows[index] : null;
  return {
    score: own ? Number(own.total_points) : 0,
    totalRuntimeMs: own ? Number(own.total_runtime_ms) : 0,
    totalMemoryKb: own ? Number(own.total_memory_kb) : 0,
    rank: !frozen && index >= 0 ? index + 1 : null,
    teamCount: frozen ? null : rows.length,
    frozen,
  };
}

// "live" reads cp_scores (admins, or participants while not frozen); "snapshot" reads the standings
// captured at the freeze (admins; participants only their own team). RLS enforces the same rules.
export async function getLeaderboard(competitionId: string, source: "live" | "snapshot" = "live"): Promise<LeaderboardRow[]> {
  const supabase = await createSupabaseServerClient();
  const columns = "registration_id, team_name, school, total_points, solved, tests_passed, total_runtime_ms, total_memory_kb, last_solved_at, problems";
  const query = source === "live" ? supabase.from("cp_scores").select(`${columns}, updated_at`) : supabase.from("cp_leaderboard_snapshots").select(columns);
  const { data } = await query
    .eq("competition_id", competitionId)
    .order("total_points", { ascending: false })
    // Runtime counts accepted runs only, so partial points alone (runtime 0) must not win a tie.
    .order("solved", { ascending: false })
    .order("tests_passed", { ascending: false })
    .order("total_runtime_ms", { ascending: true })
    .order("total_memory_kb", { ascending: true })
    // Still tied: the team that reached its score first.
    .order("last_solved_at", { ascending: true, nullsFirst: false })
    .order("team_name", { ascending: true }).throwOnError();
  return data ?? [];
}

// The team's own preliminary standing for the results page. Until the final starts it is a line of the final standings,
// which teams may read once the finalists are announced (RLS); afterwards it is the team's archived line. Null when
// neither can be read.
export async function getPreliminaryStanding(context: ContestContext): Promise<PreliminaryStanding | null> {
  const { competitionId, registrationId, session } = context;
  if (!registrationId) return null;
  const [problems, standing] = await Promise.all([
    listFinishedProblems(competitionId),
    session.round === "preliminary" ? fromStandings(competitionId, registrationId) : fromArchive(competitionId, registrationId),
  ]);
  if (!standing) return null;
  return { ...standing, problemCount: problems.filter((p) => p.round === "preliminary").length };
}

async function fromStandings(competitionId: string, registrationId: string) {
  const rows = await getLeaderboard(competitionId);
  const index = rows.findIndex((row) => row.registration_id === registrationId);
  if (index < 0) return null;
  const own = rows[index];
  return {
    rank: index + 1,
    teamCount: rows.length,
    score: Number(own.total_points),
    solved: own.solved,
    totalRuntimeMs: Number(own.total_runtime_ms),
  };
}

async function fromArchive(competitionId: string, registrationId: string) {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("cp_round_results")
    .select("rank, total_points, solved, total_runtime_ms")
    .eq("competition_id", competitionId)
    .eq("registration_id", registrationId)
    .eq("round", "preliminary")
    .maybeSingle()
    .throwOnError();
  if (!data) return null;
  return {
    rank: data.rank,
    teamCount: null,
    score: Number(data.total_points),
    solved: data.solved,
    totalRuntimeMs: Number(data.total_runtime_ms),
  };
}

// The leaderboard's problem columns: published problems of the current round in level order (participants only
// see them while live).
export async function listLeaderboardProblems(competitionId: string, round: CpRound): Promise<LeaderboardProblem[]> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("cp_problems")
    .select("id, level, title, title_en")
    .eq("competition_id", competitionId)
    .eq("round", round)
    .eq("is_published", true)
    .order("level").throwOnError();
  return data ?? [];
}

// The problems of finished rounds, names only: participants cannot read cp_problems once the contest has ended.
export async function listFinishedProblems(competitionId: string): Promise<FinishedProblem[]> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.rpc("cp_problem_names", { p_competition_id: competitionId }).throwOnError();
  return data ?? [];
}

// Every Submit of the team in both rounds, newest first, for after the contest.
export async function listTeamSubmissions(competitionId: string, registrationId: string): Promise<TeamSubmission[]> {
  const supabase = await createSupabaseServerClient();
  const [problems, { data }] = await Promise.all([
    listFinishedProblems(competitionId),
    supabase
      .from("cp_submissions")
      .select("id, problem_id, language, verdict, already_solved, passed, total, score, max_time_ms, max_memory_kb, created_at")
      .eq("registration_id", registrationId)
      .order("created_at", { ascending: false }).throwOnError(),
  ]);
  // Letters start at A again in each round.
  const rounds = Map.groupBy(problems, (p) => p.round);
  const byId = new Map([...rounds.values()].flatMap((list) => list.map((p, i) => [p.id, { ...p, letter: problemLetter(i) }] as const)));
  return (data ?? []).map(({ problem_id, ...row }) => ({ ...row, problem: byId.get(problem_id) ?? null }));
}

// ----- Admin -----

// Submissions still waiting for or in Judge0. Until this is 0 the standings of an ended round are not final. Callers check
// for an admin first.
export async function countSubmissionsBeingJudged(competitionId: string): Promise<number> {
  const { data, error } = await createSupabaseAdminClient().rpc("cp_submissions_being_judged", { p_competition_id: competitionId });
  // The deploy can reach a database before its migration does (PGRST202: function not found); the admin page still opens.
  if (error?.code === "PGRST202") return 0;
  if (error) throw new Error(`Could not count the submissions being judged: ${error.message}`);
  return data;
}

// The finalist picker: who is picked, and which teams are disqualified (never suggested).
export async function getFinalistPicks(competitionId: string): Promise<{ finalistIds: string[]; disqualifiedIds: string[] }> {
  const supabase = await createSupabaseServerClient();
  const [{ data: finalists }, { data: disqualified }] = await Promise.all([
    supabase.from("cp_finalists").select("registration_id").eq("competition_id", competitionId).throwOnError(),
    supabase.from("registrations").select("id").eq("competition_id", competitionId).not("disqualified_at", "is", null).throwOnError(),
  ]);
  return {
    finalistIds: (finalists ?? []).map((f) => f.registration_id),
    disqualifiedIds: (disqualified ?? []).map((r) => r.id),
  };
}

export async function listCpCompetitions(): Promise<CompetitionOption[]> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.from("competitions").select("id, name").eq("type", "competitive_programming").order("created_at").throwOnError();
  return data ?? [];
}

export async function getAdminContest(competitionId: string): Promise<AdminContest | null> {
  const supabase = await createSupabaseServerClient();
  const { data: autoFreezeAt } = await supabase.rpc("cp_leaderboard_freeze_check", { p_competition_id: competitionId });
  const [{ data: competition }, { data: session }, { data: problems }] = await Promise.all([
    supabase.from("competitions").select("id, name").eq("id", competitionId).maybeSingle().throwOnError(),
    supabase.from("cp_sessions").select("*").eq("competition_id", competitionId).maybeSingle().throwOnError(),
    supabase
      .from("cp_problems")
      .select("id, level, round, difficulty, title, points, is_published, time_limit_ms, memory_limit_kb, cp_test_cases(count)")
      .eq("competition_id", competitionId)
      .order("round")
      .order("level").throwOnError(),
  ]);
  if (!competition || !session) return null;

  return {
    competitionId: competition.id,
    competitionName: competition.name,
    session,
    autoFreezeAt: autoFreezeAt ?? null,
    problems: (problems ?? []).map(({ cp_test_cases, ...p }) => ({
      ...p,
      testCaseCount: (cp_test_cases as unknown as { count: number }[])[0]?.count ?? 0,
    })),
  };
}

// Read with the service role: the validator is not readable through the API (migration 20261222149400).
export async function getAdminProblem(problemId: string): Promise<AdminProblemDetail | null> {
  await requireAdmin();
  const supabase = createSupabaseAdminClient();
  const { data } = await supabase
    .from("cp_problems")
    .select("*, testCases:cp_test_cases(id, ordinal, input, expected_output, is_sample)")
    .eq("id", problemId)
    .order("ordinal", { referencedTable: "cp_test_cases" })
    .maybeSingle().throwOnError();
  const problem = data as unknown as AdminProblemDetail | null;
  if (!problem) return null;
  // A value too large to send back with the form stays in the database: the form shows its length and keeps it.
  return {
    ...problem,
    testCases: problem.testCases.map((c) => ({
      ...c,
      ...(c.input.length > TEST_CASE_INLINE_MAX_CHARS ? { input: "", inputChars: c.input.length } : {}),
      ...(c.expected_output.length > TEST_CASE_INLINE_MAX_CHARS ? { expected_output: "", outputChars: c.expected_output.length } : {}),
    })),
  };
}

const SUBMISSIONS_PAGE_SIZE = 30;

// Every team's submissions in one competition, newest first. Admin only (RLS returns a team's own rows otherwise).
export async function listAdminSubmissions(competitionId: string, filters: SubmissionFilters): Promise<AdminSubmissionList> {
  const supabase = await createSupabaseServerClient();
  const from = (filters.page - 1) * SUBMISSIONS_PAGE_SIZE;

  let query = supabase
    .from("cp_submissions")
    .select(
      `id, registration_id, language, verdict, already_solved, passed, total, score, max_time_ms, max_memory_kb, created_at,
       problem:cp_problems!inner ( id, level, title, competition_id ),
       team:registrations!inner ( team_name )`,
      { count: "exact" },
    )
    .eq("problem.competition_id", competitionId)
    .order("created_at", { ascending: false })
    .range(from, from + SUBMISSIONS_PAGE_SIZE - 1);

  if (filters.problem) query = query.eq("problem_id", filters.problem);
  if (filters.team) query = query.eq("registration_id", filters.team);
  if (filters.verdict) query = query.eq("verdict", filters.verdict);
  if (filters.q) query = query.ilike("team.team_name", searchPattern(filters.q));

  const { data, count, error } = await query;
  // A page past the last one (an old link, or fewer rows since) is empty or "range not satisfiable".
  if (filters.page > 1 && (error?.code === "PGRST103" || data?.length === 0)) return listAdminSubmissions(competitionId, { ...filters, page: 1 });
  if (error) throw new Error(`Could not load submissions: ${error.message}`);
  return {
    rows: (data ?? []) as unknown as AdminSubmissionList["rows"],
    total: count ?? 0,
    page: filters.page,
    pageSize: SUBMISSIONS_PAGE_SIZE,
  };
}

export async function listProblemOptions(competitionId: string): Promise<ProblemOption[]> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.from("cp_problems").select("id, level, title").eq("competition_id", competitionId).order("level").throwOnError();
  return data ?? [];
}

// The full record of one judged submission: code, compiler output and every test result (hidden ones included).
export async function getAdminSubmission(submissionId: string): Promise<AdminSubmissionDetail | null> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("cp_submissions")
    .select(
      `*,
       problem:cp_problems ( id, level, title, competition_id, time_limit_ms, memory_limit_kb, time_limits_ms, memory_limits_kb, points ),
       team:registrations ( id, team_name ),
       submitter:profiles ( full_name, email ),
       results:cp_submission_results ( id, verdict, time_ms, memory_kb, message, test:cp_test_cases ( ordinal, is_sample ) )`,
    )
    .eq("id", submissionId)
    .maybeSingle().throwOnError();
  if (!data) return null;

  const submission = data as unknown as AdminSubmissionDetail;
  submission.results.sort((a, b) => (a.test?.ordinal ?? 0) - (b.test?.ordinal ?? 0));
  return submission;
}

// ----- Leaving the contest page (Admin -> CP -> Activity) -----

// One row per team that left the contest page, teams still away first, then the longest total time away.
export async function listFocusSummary(competitionId: string, filters: FocusFilters): Promise<FocusSummaryRow[]> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.rpc("admin_cp_focus_summary", {
    p_competition_id: competitionId,
    p_kind: filters.kind ?? null,
    p_min_ms: filters.min * 1000,
  }).throwOnError();
  return (data ?? []).map((r) => ({
    registrationId: r.registration_id,
    teamName: r.team_name,
    warnings: Number(r.warnings),
    disqualified: r.disqualified,
    events: Number(r.events),
    totalMs: Number(r.total_ms),
    longestMs: r.longest_ms === null ? null : Number(r.longest_ms),
    tabHidden: Number(r.tab_hidden),
    windowBlur: Number(r.window_blur),
    fullscreenExit: Number(r.fullscreen_exit),
    openEvents: Number(r.open_events),
    lastLeftAt: r.last_left_at,
  }));
}

// One team's warnings and disqualification, for the disqualify button on its activity page.
export async function getTeamWarningStatus(registrationId: string): Promise<TeamWarningStatus> {
  const supabase = await createSupabaseServerClient();
  const [{ data: warnings }, { data }] = await Promise.all([
    supabase.rpc("cp_team_warnings", { p_registration_id: registrationId }).throwOnError(),
    supabase.from("registrations").select("disqualified_at, disqualification_reason").eq("id", registrationId).maybeSingle().throwOnError(),
  ]);
  return { warnings: warnings ?? 0, disqualifiedAt: data?.disqualified_at ?? null, reason: data?.disqualification_reason ?? null };
}

// Every time one team left the contest page, newest first, with the same filters as the summary.
export async function listTeamFocusEvents(competitionId: string, filters: FocusFilters & { team: string }): Promise<FocusEventRow[]> {
  const supabase = await createSupabaseServerClient();
  let query = supabase
    .from("cp_focus_events")
    .select("id, kind, left_at, returned_at, returned_by_reload, duration_ms, is_warning, member:profiles ( full_name, email ), problem:cp_problems ( level, title )")
    .eq("competition_id", competitionId)
    .eq("registration_id", filters.team)
    .order("left_at", { ascending: false })
    .limit(500);
  if (filters.kind) query = query.eq("kind", filters.kind);
  if (filters.min > 0) query = query.or(`returned_at.is.null,duration_ms.gte.${filters.min * 1000}`);
  const { data } = await query.throwOnError();
  return (data ?? []).map((e) => ({
    id: e.id,
    kind: e.kind,
    leftAt: e.left_at,
    returnedAt: e.returned_at,
    returnedByReload: e.returned_by_reload,
    durationMs: e.duration_ms,
    isWarning: e.is_warning,
    memberName: e.member ? e.member.full_name || e.member.email : null,
    problemTitle: e.problem ? `${e.problem.level}. ${e.problem.title}` : null,
  }));
}
