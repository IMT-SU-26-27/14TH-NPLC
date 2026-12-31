import type { ComponentProps, ReactNode } from "react";
import type { z } from "zod";
import type { Badge } from "@/components/ui/badge";
import type { Enums, Tables } from "@/types/database";
import type { Locale } from "@/types/i18n";
import type {
  codeSubmissionSchema,
  focusFiltersSchema,
  focusLeaveSchema,
  focusReturnSchema,
  problemSchema,
  submissionFiltersSchema,
  validateTestCasesSchema,
} from "@/lib/validations/cp";

export type CpLanguage = Enums<"cp_language">;
export type CpVerdict = Enums<"cp_verdict">;
export type CpSessionStatus = Enums<"cp_session_status">;
export type CpDifficulty = Enums<"cp_difficulty">;
export type CpRound = Enums<"cp_round">;
// A submission's response as the guidebook names it.
export type CpOutcome =
  | "accepted"
  | "solved"
  | "wrongAnswer"
  | "runtimeError"
  | "timeLimit"
  | "memoryLimit"
  | "compileError"
  | "judgeError";
// Everything a VerdictBadge shows: a guidebook response, or a state around judging that never carries a score.
export type VerdictBadgeKind = CpOutcome | "judging" | "run" | "lateRejected" | "runRefused" | "notJudged";
export type VerdictBadgeLook = { variant: ComponentProps<typeof Badge>["variant"]; className?: string; icon: ReactNode };

// Per-language limits as a problem stores them ({cpp, java, python}); a missing language uses the fallback.
export type CpLanguageLimits = Partial<Record<CpLanguage, number>>;
export type CodeConstraintConfig = { maxCodeBytes: number | null; forbiddenPatterns: string[] };
export type CodeConstraintViolation =
  | { kind: "max_code_bytes"; actualBytes: number; maxBytes: number }
  | { kind: "forbidden_pattern"; pattern: string };
// The round a ContestBar shows (cp_sessions.round).
export type ContestRound = CpRound;

export type CpSession = Tables<"cp_sessions">;
export type CpProblem = Tables<"cp_problems">;
export type CpTestCase = Tables<"cp_test_cases">;
export type CpScore = Tables<"cp_scores">;

export type CodeSubmissionInput = z.infer<typeof codeSubmissionSchema>;
// What the form sends (keepInput / keepOutput may be left out).
export type ProblemInput = z.input<typeof problemSchema>;
export type ValidateTestCasesInput = z.input<typeof validateTestCasesSchema>;
export type TestCaseInputRef = z.infer<typeof validateTestCasesSchema>["testCases"][number];
export type TestCaseValidationResult = { index: number; valid: boolean; error: string | null };

// ----- Judge0 -----

export type Judge0Run = {
  sourceCode: string;
  language: CpLanguage;
  stdin: string;
  cpuTimeLimitSeconds: number;
  memoryLimitKb: number;
};

export type Judge0Result = {
  statusId: number;
  timeSeconds: number | null;
  memoryKb: number | null;
  stdout: string;
  stderr: string;
  compileOutput: string;
  message: string;
};

// ----- Judging -----

export type JudgeCase = Pick<CpTestCase, "id" | "ordinal" | "input" | "expected_output" | "is_sample">;
export type JudgeProblem = Pick<CpProblem, "time_limit_ms" | "memory_limit_kb" | "time_limits_ms" | "memory_limits_kb">;

export type TestOutcome = {
  testCaseId: string;
  ordinal: number;
  isSample: boolean;
  verdict: CpVerdict;
  timeMs: number | null;
  memoryKb: number | null;
  // Only filled for sample tests, so hidden test data never reaches the browser.
  input?: string;
  expectedOutput?: string;
  stdout?: string;
  stderr?: string;
};

export type JudgeSummary = {
  verdict: CpVerdict;
  passed: number;
  total: number;
  maxTimeMs: number | null;
  maxMemoryKb: number | null;
  compileOutput: string;
  tests: TestOutcome[];
};

export type SubmissionOutcome = JudgeSummary & {
  submissionId: string | null; // null for sample runs
  // What this submission did to the team total: +points (first Accepted), 0 (Solved again, judge error) or -penalty.
  score: number;
  // Accepted on a problem the team had already solved ("Yes - Solved").
  alreadySolved: boolean;
  points: number;
  // The problem's best runtime before this submission (null: not solved before, or a sample run). With
  // alreadySolved, a lower maxTimeMs means this run replaced the best runtime and memory.
  previousBestTimeMs: number | null;
  // "Submit #n": the team's nth submission on this problem (null for sample runs).
  submissionNumber: number | null;
};

// ----- Contest pages -----

export type ContestProblemListItem = Pick<CpProblem, "id" | "level" | "difficulty" | "title" | "title_en" | "points"> & {
  // Net points on this problem (+points once solved, minus penalties); null when not tried yet.
  netPoints: number | null;
  wrongAttempts: number;
  bestTimeMs: number | null;
  bestMemoryKb: number | null;
  solved: boolean;
};

// The signed-in participant's own CP team, for the results-of-the-round page.
export type CpTeamResult = {
  teamName: string;
  disqualifiedAt: string | null;
  reason: string | null;
  // Whether the team made the final; null until the admin announces the finalists.
  qualification: "qualified" | "notQualified" | null;
};

export type QualificationResultProps = {
  lang: Locale;
  teamName: string;
  qualified: boolean;
  // null when the standing cannot be read.
  standing: PreliminaryStanding | null;
  // The final standings page is open: the preliminary has ended and the final has not started.
  showStandings: boolean;
};

export type PreliminaryStanding = {
  rank: number;
  // null once the final has started: a team can then read only its own archived line.
  teamCount: number | null;
  score: number;
  solved: number;
  problemCount: number;
  totalRuntimeMs: number;
};

export type DisqualifiedResultProps = {
  lang: Locale;
  teamName: string;
  disqualifiedAt: string;
  reason: string | null;
};

export type ContestContext = {
  competitionId: string;
  registrationId: string | null; // null for admins previewing
  teamName: string | null;
  session: CpSession;
  // When the participants' leaderboard closes for the last 15 minutes (null: not on its own).
  autoFreezeAt: string | null;
};

export type ProblemView = Pick<
  CpProblem,
  | "id"
  | "competition_id"
  | "level"
  | "difficulty"
  | "title"
  | "statement"
  | "input_format"
  | "output_format"
  | "constraints"
  | "title_en"
  | "statement_en"
  | "input_format_en"
  | "output_format_en"
  | "constraints_en"
  | "time_limit_ms"
  | "memory_limit_kb"
  | "time_limits_ms"
  | "memory_limits_kb"
  | "points"
> & {
  samples: Pick<CpTestCase, "id" | "ordinal" | "input" | "expected_output">[];
};

export type RecentSubmission = {
  id: string;
  // "Submit #n" for this team on this problem, counted from the first submission.
  number: number;
  language: CpLanguage;
  verdict: CpVerdict;
  passed: number;
  total: number;
  score: number;
  already_solved: boolean;
  // Slowest test and largest memory of the submission.
  max_time_ms: number | null;
  max_memory_kb: number | null;
  created_at: string;
};

// The team's own line on the problem list summary (screen 3). Rank is null when the team is not on the
// leaderboard yet. While frozen, the totals are those at the moment it closed; rank and teamCount are null.
export type TeamStanding = {
  score: number;
  totalRuntimeMs: number;
  totalMemoryKb: number;
  rank: number | null;
  teamCount: number | null;
  frozen: boolean;
};

export type LeaderboardRow = Pick<
  CpScore,
  "registration_id" | "team_name" | "school" | "total_points" | "solved" | "tests_passed" | "total_runtime_ms" | "total_memory_kb" | "last_solved_at" | "problems"
> &
  // Missing in the standings captured at the freeze.
  Partial<Pick<CpScore, "updated_at">>;

// One team's result on one problem, from cp_scores.problems.
export type ProblemStatus = { solved: boolean; wrong: number };

// A leaderboard column.
// title_en is left out where only admins look (the admin leaderboard shows the Indonesian title).
// What participants still get of a problem after the contest (cp_problem_names).
export type FinishedProblem = Pick<CpProblem, "id" | "round" | "level" | "title" | "title_en">;

// One Submit in the team's history of the whole contest; problem is null when an admin unpublished it afterwards.
export type TeamSubmission = Omit<RecentSubmission, "number"> & { problem: (FinishedProblem & { letter: string }) | null };

export type TeamSubmissionRowsProps = {
  submissions: TeamSubmission[];
  lang: Locale;
};

export type ResultHeadingProps = {
  lang: Locale;
  title: string;
  lead: string;
};

export type LeaderboardProblem = Pick<CpProblem, "id" | "level" | "title"> & Partial<Pick<CpProblem, "title_en">>;

// ----- Contest foundation components (design v89) -----

export type LeaderboardCellSize = "sm" | "default" | "lg";

export type LeaderboardProblemCellProps = {
  status: ProblemStatus | null;
  // sm: phone list (30x24, no wrong count under the check); default: 1440 table (38x30); lg: big screen (56x40).
  size?: LeaderboardCellSize;
};

export type LeaderboardLegendProps = {
  size?: "default" | "lg";
  className?: string;
};

export type ProblemStatusBadgeProps = {
  status: ProblemStatus | null;
};

export type ScoreDeltaProps = {
  // cp_submissions.score / SubmissionOutcome.score. null: show nothing (Run, judging, refused).
  score: number | null;
  className?: string;
};

export type ContestBarView = "problems" | "problem" | "leaderboard" | "waiting" | "locked";

// What the status badge says. Derived from the session (and the team) by contestBarStatus().
export type ContestBarStatus = "live" | "paused" | "ended" | "disqualified" | "scheduled" | "unscheduled";

export type ContestBarProps = {
  lang: Locale;
  context: ContestContext;
  // The page it sits on: marks the active nav item; the waiting room hides "Problems".
  view: ContestBarView;
  round?: ContestRound;
  disqualified?: boolean;
};

// Frame of a contest screen. context null: no contest to show, so the site header stays instead of the bar.
export type ContestShellProps = {
  lang: Locale;
  context: ContestContext | null;
  view: ContestBarView;
  children: ReactNode;
};

export type ContestShellSkeletonProps = {
  children: ReactNode;
  // The problem page uses the full width.
  wide?: boolean;
};

export type TeamStandingSummaryProps = {
  standing: TeamStanding;
  lang: Locale;
};

// One state of the result panel (board cp-02-panel-hasil) for the internal components page.
export type PanelStateFixture = {
  id: string;
  // null: the state has no verdict badge (empty panel, alerts).
  kind: VerdictBadgeKind | null;
  score: number | null;
  passed?: number;
  total?: number;
  maxTimeMs?: number;
  maxMemoryKb?: number;
  notes: { key: string; params?: Record<string, string | number> }[];
  // Shown as an Alert instead of a result (busy judge, time up, disqualified).
  alert?: "warning" | "destructive" | "default";
};

export type ContestComponentsPreviewProps = {
  lang: Locale;
};

export type ContestStatusBadgeProps = {
  status: ContestBarStatus;
};

export type ContestTimerProps = {
  competitionId: string;
  status: CpSessionStatus;
  scheduledStartAt: string | null;
  endsAt: string | null;
  pausedAt: string | null;
  // default: contest bar (28px); lg: big screen (56px).
  size?: "default" | "lg";
  // Ask the server to end the contest when the countdown reaches zero (off for previews).
  finishAtZero?: boolean;
};

// The admin's finalist picker: the preliminary standings, which teams are picked, and which are disqualified.
export type FinalRoundCardProps = {
  contest: AdminContest;
  /** Submissions not judged yet: the finalists are picked once this is 0. */
  judging: number;
  standings: LeaderboardRow[];
  finalistIds: string[];
  disqualifiedIds: string[];
};

export type AdminProblemRow = Pick<CpProblem, "id" | "level" | "round" | "difficulty" | "title" | "points" | "is_published" | "time_limit_ms" | "memory_limit_kb"> & {
  testCaseCount: number;
};

// A value over TEST_CASE_INLINE_MAX_CHARS comes back empty, with its length in inputChars / outputChars.
export type AdminProblemDetail = CpProblem & {
  testCases: (Pick<CpTestCase, "id" | "ordinal" | "input" | "expected_output" | "is_sample"> & { inputChars?: number; outputChars?: number })[];
};

export type AdminContest = {
  competitionId: string;
  competitionName: string;
  session: CpSession;
  autoFreezeAt: string | null;
  problems: AdminProblemRow[];
};

// ----- Component props -----

export type CpProblemPageProps = {
  params: Promise<{ lang: string; id: string }>;
};

export type ProblemWorkspaceProps = {
  problemId: string;
  // "C" for the third problem of the round; null when an admin opens one that is not in the round's list.
  letter: string | null;
  // Whose code drafts to open: teams may share a computer.
  team: string;
  // Above the panels from 1024px; on phones the tabs come between the two.
  switcher: ReactNode;
  warnings: ReactNode;
  statement: ReactNode;
  recent: RecentSubmission[];
  cooldownSeconds: number;
  // This problem's own limits for each language, for the Time and Memory Limit explanations.
  limits: ProblemLimits;
  // The team's score on this problem, to say when a submission was not better; null before the first one.
  bestPoints: number | null;
  // When Run and Submit close; null for an admin's preview, which never closes.
  endsAt: string | null;
};

export type ProblemLimits = Record<CpLanguage, { timeMs: number; memoryKb: number }>;

// Why Run and Submit are closed on the open problem page: its clock ran out, the server ended the contest, or the team
// is disqualified.
export type ContestClosed = "timeUp" | "ended" | "disqualified";

export type ContestProblemBodyProps = {
  id: string;
  lang: Locale;
  context: ContestContext;
  isAdmin: boolean;
  userId: string;
};

export type ProblemStatementProps = {
  problem: ProblemView;
  lang: Locale;
  // Both only on the contest page: the admin preview has no team and shows the level instead.
  letter?: string | null;
  progress?: ContestProblemListItem | null;
};

export type ProblemProgressProps = {
  progress: ContestProblemListItem;
};

export type SampleValueProps = {
  label: string;
  value: string;
};

export type ProblemSwitcherProps = {
  problems: ContestProblemListItem[];
  currentId: string;
  lang: Locale;
};

export type ProblemSwitcherItemProps = {
  href: string;
  letter: string;
  title: string;
  label: string;
  current: boolean;
  solved: boolean;
  wrongAttempts: number;
};

export type WarningCountProps = {
  count: number;
  // false for an admin's preview: nothing is recorded, so fullscreen is not asked for.
  monitored: boolean;
};

export type ContestNoticeProps = {
  tone: "default" | "warning" | "destructive";
  icon: ReactNode;
  lead: string;
  action?: ReactNode;
  quiet?: boolean;
  children: ReactNode;
};

export type FullscreenNoticeProps = {
  // Seconds left before being out of fullscreen counts as a warning; null when nothing is counting.
  secondsLeft: number | null;
  // Was in fullscreen before; false when the team has not entered it yet on this page load.
  exited: boolean;
  onEnter: () => void;
};

// since is on this browser's clock.
export type OutsideFullscreen = { since: number; exited: boolean };

export type PanelDividerProps = {
  id: string;
  label: string;
  onReset: () => void;
};

// A warning the team just got. away is null when the page was closed while away, so its length is not known here.
export type FocusWarning = {
  count: number;
  away: { kind: CpFocusKind; ms: number; returnedAt: number } | null;
};

export type FocusWarningBannerProps = {
  warning: FocusWarning;
  onDismiss: () => void;
};

export type CodeEditorPanelProps = {
  language: CpLanguage;
  onLanguageChange: (language: CpLanguage) => void;
  code: string;
  onCodeChange: (code: string) => void;
  letter: string | null;
  onReset: () => void;
  onRun: () => void;
  onSubmit: () => void;
  pending: JudgeKind | null;
  cooldownLeft: number;
  cooldownSeconds: number;
  // The statement is hidden and the editor fills the page. onToggleEnlarged is left out on phones, which use tabs.
  enlarged?: boolean;
  onToggleEnlarged?: () => void;
  // Set: the editor is read-only and Run and Submit are disabled.
  closed: ContestClosed | null;
};

export type JudgeButtonsProps = Pick<CodeEditorPanelProps, "pending" | "cooldownLeft" | "onRun" | "onSubmit"> & {
  closed: boolean;
};

export type ResetCodeButtonProps = {
  letter: string | null;
  language: CpLanguage;
  className?: string;
  labelClassName?: string;
  disabled?: boolean;
  onReset: () => void;
};

export type JudgeKind = "run" | "submit";

// A Run or Submit on its way. number is the "Submit #n" it will get; sentAt is on this browser's clock.
export type JudgeRequest = { kind: JudgeKind; number: number; language: CpLanguage; sentAt: number };

export type JudgingProgressProps = {
  request: JudgeRequest;
  closed: boolean;
};

export type ResultHeaderProps = {
  title: string;
  sentAt: string;
  language: CpLanguage;
  // The verdict badge and score change.
  children?: ReactNode;
};

export type ClosedNoticeProps = {
  closed: ContestClosed;
  short?: boolean;
};

// What the last Run or Submit gave: a judged result, or the reason it was refused (dictionary key). afterEnd: the result
// came in after the contest time ran out. waitedMs: how long the refusal took.
export type JudgeReport =
  | { ok: true; outcome: SubmissionOutcome; language: CpLanguage; sentAt: string; afterEnd: boolean }
  | { ok: false; request: JudgeRequest; waitedMs: number; message: string; params?: Record<string, string | number> };

export type ResultNote = { key: string; params?: Record<string, string | number> };

// Turns the numbers in a ResultNote into the page's language. where: "hidden test #6 and #8".
export type NoteFormat = {
  seconds: (ms: number) => string;
  score: (value: number) => string;
  timeLimit: string;
  memoryLimit: string;
  where: (kind: "hidden" | "sample" | "mixed", tests: string[]) => string;
};

export type ResultsPanelProps = {
  report: JudgeReport | null;
  recent: RecentSubmission[];
  pending: JudgeRequest | null;
  limits: ProblemLimits;
  bestPoints: number | null;
  closed: ContestClosed | null;
  // The wait after a submit, which a busy judge does not start.
  cooldownSeconds: number;
  onSubmitAgain: () => void;
};

export type SubmissionResultProps = {
  report: Extract<JudgeReport, { ok: true }>;
  recent: RecentSubmission[];
  limits: ProblemLimits;
  bestPoints: number | null;
};

export type RefusedNoticeProps = {
  report: Extract<JudgeReport, { ok: false }>;
  closed: boolean;
  cooldownSeconds: number;
  onSubmitAgain: () => void;
};

export type TestResultsTableProps = {
  tests: TestOutcome[];
  timeLimitMs: number;
};

export type FailedSampleProps = {
  test: TestOutcome;
  heading: boolean;
};

export type CompilerOutputProps = {
  output: string;
  // false: the code compiled and these are only warnings.
  failed: boolean;
};

export type SubmissionHistoryProps = {
  recent: RecentSubmission[];
};

// The phone tabs of the problem page.
export type WorkspaceTab = "problem" | "code" | "result";

export type DifficultyBadgeProps = {
  difficulty: CpDifficulty;
  label: string;
};

export type VerdictBadgeProps = {
  kind: VerdictBadgeKind;
  className?: string;
};

// One test case's raw Judge0 verdict (admin submission detail, verdict guide).
export type TestVerdictBadgeProps = {
  verdict: CpVerdict;
};

export type LeaderboardTableProps = {
  // cp_sessions.updated_at the page was rendered with, to notice a change made before Realtime was connected.
  // Undefined when the status changed while the page was opening, so it no longer fits: the first connection moves the team.
  updatedAt: string | undefined;
  initialRows: LeaderboardRow[];
  // Published problems in level order, one column each.
  problems: LeaderboardProblem[];
  competitionId: string;
  highlightRegistrationId: string | null;
  // Who is looking: admins always get live scores; participants get no rows while frozen.
  viewer: "admin" | "participant";
  frozenAt: string | null;
  // The current freeze came from the automatic cut-off, not from an admin.
  frozenAuto: boolean;
  // When the participants' leaderboard closes on its own (null: not on its own).
  autoFreezeAt: string | null;
  // Draw the "makes the final" line under this rank (the preliminary's final standings only).
  cutoffAfter?: number | null;
  // The participants' page with the final standings (/cp/result/leaderboard).
  afterContest?: boolean;
};

// One page of the standings; start is the number of teams above it.
export type LeaderboardGridProps = {
  rows: LeaderboardRow[];
  start: number;
  problems: LeaderboardProblem[];
  highlightRegistrationId: string | null;
  // The team whose row just changed, for a short fade.
  changedId: string | null;
  cutoffAfter?: number | null;
  size?: "default" | "lg";
  className?: string;
};

export type LeaderboardListProps = Omit<LeaderboardGridProps, "changedId" | "size">;

export type LeaderboardOwnPositionProps = {
  rank: number;
  teamName: string;
  score: number;
  className?: string;
};

// The 1920x1080 standings for the hall (/admin/cp/display). rows is empty while the leaderboard is closed.
export type ContestDisplayProps = {
  context: ContestContext;
  rows: LeaderboardRow[];
  problems: LeaderboardProblem[];
  disqualifiedIds: string[];
};

export type LeaderboardFreezeButtonProps = {
  competitionId: string;
  frozen: boolean;
};

export type ContestStatusProps = {
  competitionId: string;
  // cp_sessions.updated_at the page was rendered with, to notice a change made before Realtime was connected.
  // Undefined when the status changed while the page was opening, so it no longer fits: the first connection moves the team.
  updatedAt: string | undefined;
  // When the participants' leaderboard closes for the last 15 minutes (null once frozen).
  refreshAt: string | null;
  // The problem page: when the contest ends it stays open, read-only, so a last result can still be read.
  stayAtEnd?: boolean;
};

export type WaitingRoomProps = {
  competitionId: string;
  status: CpSessionStatus;
  // cp_sessions.updated_at the page was rendered with, to notice a change made before Realtime was connected.
  // Undefined when the status changed while the page was opening, so it no longer fits: the first connection moves the team.
  updatedAt: string | undefined;
  round: CpRound;
  scheduledStartAt: string | null;
  endsAt: string | null;
  pausedAt: string | null;
  durationSeconds: number | null;
  teamName: string | null;
  // null for admins previewing.
  memberCount: number | null;
  // The rules column, rendered on the server; not shown once the contest has ended.
  aside: ReactNode;
};

export type WaitingFactsProps = Pick<WaitingRoomProps, "round" | "durationSeconds" | "teamName" | "memberCount">;

export type WaitingRulesProps = {
  lang: Locale;
  round: CpRound;
  paused: boolean;
};

export type CodeTextProps = {
  text: string;
};

export type ContestClockProps = {
  competitionId: string;
  status: CpSessionStatus;
  endsAt: string | null;
  pausedAt: string | null;
};

export type ProblemListProps = {
  problems: ContestProblemListItem[];
  lang: Locale;
};

export type ProblemImageButtonProps = {
  // Receives the Markdown to insert, e.g. "![Gambar](https://res.cloudinary.com/...)".
  onInsert: (markdown: string) => void;
};

export type ProblemFormProps = {
  competitionId: string;
  problem: AdminProblemDetail | null;
};

export type ContestTransition = {
  to: CpSessionStatus;
  label: string;
  title: string;
  description: string;
  icon: React.ComponentType;
  destructive?: boolean;
};

export type ContestTransitionButtonProps = {
  competitionId: string;
  status: CpSessionStatus;
  transition: ContestTransition;
};

export type ContestControlProps = {
  contest: AdminContest;
};

export type AdminCpPageProps = {
  params: Promise<{ lang: string }>;
  searchParams: Promise<{ competition?: string }>;
};

export type AdminCpSectionProps = {
  lang: Locale;
  searchParams: Promise<{ competition?: string }>;
};

export type AdminProblemPageProps = {
  params: Promise<{ lang: string; id?: string }>;
  searchParams: Promise<{ competition?: string }>;
};

export type AdminProblemPreviewPageProps = {
  params: Promise<{ lang: string; id: string }>;
};

export type DeleteProblemButtonProps = {
  problemId: string;
};

// An uploaded test case .txt waiting for the save.
export type TestCaseFile = { publicId: string; name: string; bytes: number };

export type TestCaseDraft = {
  key: string;
  id?: string;
  input: string;
  expectedOutput: string;
  inputFile?: TestCaseFile;
  outputFile?: TestCaseFile;
  // Length of a saved value too large to load into the form; set means "keep it as it is".
  inputKeptChars?: number;
  outputKeptChars?: number;
  isSample: boolean;
};

export type TestCaseValueFieldProps = {
  id: string;
  label: string;
  value: string;
  file?: TestCaseFile;
  keptChars?: number;
  required?: boolean;
  onText: (value: string) => void;
  onFile: (file: TestCaseFile) => void;
  // Drops a file or a kept value and goes back to an empty text box.
  onClear: () => void;
};

// ----- Admin submissions -----

export type SubmissionFilters = z.infer<typeof submissionFiltersSchema>;

export type CpSubmission = Tables<"cp_submissions">;

export type AdminSubmissionRow = Pick<
  CpSubmission,
  "id" | "registration_id" | "language" | "verdict" | "already_solved" | "passed" | "total" | "score" | "max_time_ms" | "max_memory_kb" | "created_at"
> & {
  problem: Pick<CpProblem, "id" | "level" | "title">;
  team: { team_name: string };
};

export type AdminSubmissionList = {
  rows: AdminSubmissionRow[];
  total: number;
  page: number;
  pageSize: number;
};

export type ProblemOption = Pick<CpProblem, "id" | "level" | "title">;

export type AdminSubmissionResult = {
  id: number;
  verdict: CpVerdict;
  time_ms: number | null;
  memory_kb: number | null;
  message: string | null;
  test: Pick<CpTestCase, "ordinal" | "is_sample"> | null;
};

export type AdminSubmissionDetail = CpSubmission & {
  problem: Pick<CpProblem, "id" | "level" | "title" | "competition_id" | "time_limit_ms" | "memory_limit_kb" | "time_limits_ms" | "memory_limits_kb" | "points">;
  team: { id: string; team_name: string };
  submitter: { full_name: string; email: string } | null;
  results: AdminSubmissionResult[];
};

export type AdminSubmissionsPageProps = {
  params: Promise<{ lang: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export type AdminSubmissionsSectionProps = {
  lang: Locale;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export type AdminSubmissionPageProps = {
  params: Promise<{ lang: string; id: string }>;
};

export type SubmissionFiltersFormProps = {
  filters: SubmissionFilters;
  competitionId: string;
  problems: ProblemOption[];
};

export type AdminSubmissionsTableProps = {
  list: AdminSubmissionList;
  filters: SubmissionFilters;
  competitionId: string;
  lang: Locale;
};

export type SubmissionCodeViewerProps = {
  code: string;
  language: CpLanguage;
  label: string;
};

// ----- Verdict guide -----

export type VerdictGuideState = {
  open: boolean;
  target: CpVerdict | null;
  onOpenChange: (open: boolean) => void;
};

export type VerdictGuideProps = {
  className?: string;
};

export type VerdictGuideEntry = {
  title: string;
  description: string;
  causes?: string[];
  fixes?: string[];
};

// ----- Leaving the contest page -----

export type CpFocusKind = Enums<"cp_focus_kind">;
export type FocusLeaveInput = z.infer<typeof focusLeaveSchema>;
export type FocusReturnInput = z.infer<typeof focusReturnSchema>;
export type FocusFilters = z.infer<typeof focusFiltersSchema>;

export type FocusSummaryRow = {
  registrationId: string;
  teamName: string;
  warnings: number;
  disqualified: boolean;
  events: number;
  totalMs: number;
  longestMs: number | null;
  tabHidden: number;
  windowBlur: number;
  fullscreenExit: number;
  openEvents: number;
  lastLeftAt: string;
};

export type FocusEventRow = {
  id: string;
  kind: CpFocusKind;
  leftAt: string;
  returnedAt: string | null;
  returnedByReload: boolean;
  durationMs: number | null;
  isWarning: boolean;
  memberName: string | null;
  problemTitle: string | null;
};

// After a return is recorded: whether it became a warning, and the team's warnings so far.
export type FocusReturnResult = {
  warned: boolean;
  warnings: number;
};

// The team page of Admin -> CP -> Activity: its warnings and disqualification, for the disqualify button.
export type TeamWarningStatus = {
  warnings: number;
  disqualifiedAt: string | null;
  reason: string | null;
};

export type ContestFocusMonitorProps = {
  live: boolean;
};

export type FocusAwayState = {
  kind: CpFocusKind;
  startedAt: number;
  // Resolves to the recorded row id (null when the server refused it, e.g. the contest is not live).
  id: Promise<string | null>;
};

export type AdminFocusPageProps = {
  params: Promise<{ lang: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export type FocusWarningsBadgeProps = {
  count: number;
  label: string;
};

export type AdminFocusSectionProps = {
  lang: Locale;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export type FocusFiltersFormProps = {
  filters: FocusFilters;
  competitionId: string;
};

export type FocusKindBadgeProps = {
  kind: CpFocusKind;
  label: string;
};

export type StillAwayBadgeProps = {
  label: string;
};

// Result of waiting in the web-side judge queue (src/lib/cp/judge-queue.ts).
export type JudgeQueueResult<T> = { ok: true; value: T } | { ok: false; reason: "full" | "unavailable" };
