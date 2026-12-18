"use server";

import { refresh } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getCurrentUser } from "@/lib/data/auth";
import { Judge0Error, runOnJudge0, verdictFor } from "@/lib/judge0/server";
import { checkCodeConstraints } from "@/lib/cp/constraints";
import { withJudgeGate } from "@/lib/cp/judge-gate";
import { inJudgeQueue } from "@/lib/cp/judge-queue";
import { languageMemoryLimitKb, languageTimeLimitMs } from "@/lib/cp/time-limit";
import { readDeviceId } from "@/lib/team-device";
import { codeSubmissionSchema } from "@/lib/validations/cp";
import type { ActionResult } from "@/types";
import type { CurrentUser } from "@/types/auth";
import type { CodeSubmissionInput, JudgeCase, JudgeProblem, JudgeSummary, SubmissionOutcome, TestOutcome } from "@/types/cp";

const MESSAGE_LIMIT = 4000;
const trim = (text: string) => (text.length > MESSAGE_LIMIT ? `${text.slice(0, MESSAGE_LIMIT)}\n…` : text);

// At most one judging per team per window, so a flood of parallel requests reaches Judge0 once.
const RUN_WINDOW_SECONDS = 5;
const SUBMIT_MIN_WINDOW_SECONDS = 5;

// Atomic claim in the database (cp_claim_judge): of many parallel calls for one team, one gets true.
async function claimJudge(registrationId: string, kind: "run" | "submit", seconds: number): Promise<boolean> {
  const { data, error } = await createSupabaseAdminClient().rpc("cp_claim_judge", {
    p_registration_id: registrationId,
    p_kind: kind,
    p_seconds: seconds,
  });
  // Open only while the migration is not applied yet (PGRST202: function not found). Any other error refuses, so a
  // database under load does not drop the limit exactly when it is needed.
  if (error) return error.code === "PGRST202";
  return data === true;
}

// Runs the code against each case on Judge0. Hidden cases never carry their data back to the browser.
async function judge(input: CodeSubmissionInput, problem: JudgeProblem, cases: JudgeCase[]): Promise<JudgeSummary> {
  const cpuTimeLimitSeconds = languageTimeLimitMs(problem, input.language) / 1000;
  const memoryLimitKb = languageMemoryLimitKb(problem, input.language);
  const results = await runOnJudge0(
    cases.map((c) => ({
      sourceCode: input.sourceCode,
      language: input.language,
      stdin: c.input,
      cpuTimeLimitSeconds,
      memoryLimitKb,
    })),
  );

  const tests: TestOutcome[] = cases.map((c, i) => {
    const r = results[i];
    const verdict = verdictFor(r, c.expected_output, memoryLimitKb);
    return {
      testCaseId: c.id,
      ordinal: c.ordinal,
      isSample: c.is_sample,
      verdict,
      timeMs: r.timeSeconds === null ? null : Math.round(r.timeSeconds * 1000),
      memoryKb: r.memoryKb,
      // Judge0's own failures (internal / exec format) carry server paths, not anything the player wrote.
      ...(c.is_sample
        ? {
            input: c.input,
            expectedOutput: c.expected_output,
            stdout: trim(r.stdout),
            stderr: verdict === "internal_error" || verdict === "exec_format_error" ? "" : trim(r.stderr || r.message),
          }
        : {}),
    };
  });

  const passed = tests.filter((t) => t.verdict === "accepted").length;
  const firstFailure = tests.find((t) => t.verdict !== "accepted");
  const times = tests.map((t) => t.timeMs).filter((v): v is number => v !== null);
  const memories = tests.map((t) => t.memoryKb).filter((v): v is number => v !== null);

  return {
    verdict: firstFailure?.verdict ?? "accepted",
    passed,
    total: tests.length,
    maxTimeMs: times.length ? Math.max(...times) : null,
    maxMemoryKb: memories.length ? Math.max(...memories) : null,
    compileOutput: trim(results.find((r) => r.compileOutput)?.compileOutput ?? ""),
    tests,
  };
}

// Loads the problem through the user's own session, so RLS decides whether the contest is live for them.
async function loadAccess(problemId: string, user: CurrentUser) {
  const supabase = await createSupabaseServerClient();
  const { data: problem } = await supabase
    .from("cp_problems")
    .select("id, competition_id, points, time_limit_ms, memory_limit_kb, time_limits_ms, memory_limits_kb, max_code_bytes, forbidden_patterns")
    .eq("id", problemId)
    .maybeSingle();
  if (!problem) return { error: "cp.errors.notAvailable" } as const;

  const { data: access } = await supabase.rpc("cp_access");
  const row = access?.find((r) => r.competition_id === problem.competition_id);
  if (user.role !== "admin" && (!row || row.session_status !== "live")) return { error: "cp.errors.notLive" } as const;
  if (user.role !== "admin") {
    const [{ data: allowed }, { data: team }] = await Promise.all([
      // One device per team: a browser without the id (nil) only passes while no device holds the team.
      supabase.rpc("team_device_allows", {
        p_competition_id: problem.competition_id,
        p_device_id: (await readDeviceId()) ?? "00000000-0000-0000-0000-000000000000",
      }),
      // Checked before Judge0: a team disqualified with its page still open must not keep using the judge.
      supabase.from("registrations").select("disqualified_at").eq("id", row!.registration_id).single(),
    ]);
    if (team?.disqualified_at) return { error: "cp.errors.disqualified" } as const;
    if (!allowed) return { error: "cp.errors.otherDevice" } as const;
  }

  return { problem, registrationId: row?.registration_id ?? null } as const;
}

function validateSubmissionConstraints(
  sourceCode: string,
  problem: { max_code_bytes: number | null; forbidden_patterns: string[] },
): ActionResult<never> | null {
  const violation = checkCodeConstraints(sourceCode, {
    maxCodeBytes: problem.max_code_bytes,
    forbiddenPatterns: problem.forbidden_patterns ?? [],
  });
  if (!violation) return null;
  if (violation.kind === "max_code_bytes") {
    return {
      ok: false,
      message: "cp.errors.codeExceedsProblemLimit",
      params: { actual: violation.actualBytes, max: violation.maxBytes },
    };
  }
  return {
    ok: false,
    message: "cp.errors.forbiddenPattern",
    params: { pattern: violation.pattern },
  };
}

// Refuses a request while the same user's previous one of this kind is still running, after only the session check.
async function gated(
  kind: "run" | "submit",
  work: (input: CodeSubmissionInput, user: CurrentUser) => Promise<ActionResult<SubmissionOutcome>>,
  input: CodeSubmissionInput,
): Promise<ActionResult<SubmissionOutcome>> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, message: "errors.signInAgain" };
  return withJudgeGate(`${user.id}:${kind}`, { ok: false, message: "cp.errors.judgeBusy" }, () => work(input, user));
}

// "Run" button: sample tests only, nothing is recorded.
export async function runSamples(input: CodeSubmissionInput): Promise<ActionResult<SubmissionOutcome>> {
  return gated("run", runSamplesNow, input);
}

async function runSamplesNow(input: CodeSubmissionInput, user: CurrentUser): Promise<ActionResult<SubmissionOutcome>> {
  const parsed = codeSubmissionSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };

  const access = await loadAccess(parsed.data.problemId, user);
  if ("error" in access) return { ok: false, message: access.error! };
  // Before the claim: code refused here never reaches Judge0, so it should not use up the Run window.
  const constraintError = validateSubmissionConstraints(parsed.data.sourceCode, access.problem);
  if (constraintError) return constraintError;
  // Admins previewing have no team and are not limited.
  if (access.registrationId && !(await claimJudge(access.registrationId, "run", RUN_WINDOW_SECONDS))) {
    return { ok: false, message: "cp.errors.runCooldown", params: { seconds: RUN_WINDOW_SECONDS } };
  }

  const supabase = await createSupabaseServerClient();
  const { data: samples } = await supabase
    .from("cp_test_cases")
    .select("id, ordinal, input, expected_output, is_sample")
    .eq("problem_id", access.problem.id)
    .eq("is_sample", true)
    .order("ordinal");
  if (!samples?.length) return { ok: false, message: "cp.errors.noSamples" };

  try {
    // Runs wait in the same queue as Submits: they use the same Judge0 workers.
    const queued = await inJudgeQueue(access.registrationId, "run", () => judge(parsed.data, access.problem, samples));
    if (!queued.ok) return { ok: false, message: queued.reason === "full" ? "cp.errors.queueFull" : "cp.errors.judgeUnavailable" };
    const summary = queued.value;
    return {
      ok: true,
      data: {
        ...summary,
        submissionId: null,
        score: 0,
        alreadySolved: false,
        points: access.problem.points,
        previousBestTimeMs: null,
        submissionNumber: null,
      },
    };
  } catch (error) {
    return { ok: false, message: error instanceof Judge0Error ? "cp.errors.judgeUnavailable" : "errors.generic" };
  }
}

// "Submit" button: every test case, scored and recorded for the team.
export async function submitSolution(input: CodeSubmissionInput): Promise<ActionResult<SubmissionOutcome>> {
  return gated("submit", submitSolutionNow, input);
}

async function submitSolutionNow(input: CodeSubmissionInput, user: CurrentUser): Promise<ActionResult<SubmissionOutcome>> {
  const parsed = codeSubmissionSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };

  const access = await loadAccess(parsed.data.problemId, user);
  if ("error" in access) return { ok: false, message: access.error! };
  if (!access.registrationId) return { ok: false, message: "cp.errors.adminPreview" };
  const { problem, registrationId } = access;

  const constraintError = validateSubmissionConstraints(parsed.data.sourceCode, problem);
  if (constraintError) return constraintError;

  const admin = createSupabaseAdminClient();

  const [{ data: session }, { data: best }] = await Promise.all([
    admin.from("cp_sessions").select("submission_cooldown_seconds, scheduled_end_at").eq("competition_id", problem.competition_id).single(),
    // The best runtime before this submission, so a repeat Accepted can say whether it was faster.
    admin
      .from("cp_problem_scores")
      .select("solved, best_time_ms")
      .eq("registration_id", registrationId)
      .eq("problem_id", problem.id)
      .maybeSingle(),
  ]);
  // Strict deadline on arrival; the database allows a short grace only for code already being judged.
  if (session?.scheduled_end_at && Date.now() >= new Date(session.scheduled_end_at).getTime()) {
    return { ok: false, message: "cp.errors.timeUp" };
  }
  // The cooldown counts from arrival: the claim spaces a team's submissions before any judging, and nothing checks it
  // again on save, because judging can take longer than the cooldown itself.
  const window = Math.max(session?.submission_cooldown_seconds ?? 0, SUBMIT_MIN_WINDOW_SECONDS);
  if (!(await claimJudge(registrationId, "submit", window))) {
    return { ok: false, message: "cp.errors.cooldown", params: { seconds: window } };
  }

  // Nothing was recorded when judging does not happen, so the team may try again at once.
  const releaseClaim = () => admin.from("cp_judge_claims").delete().eq("registration_id", registrationId).eq("kind", "submit");

  let judged: { summary: JudgeSummary | null; arrivedAt: string };
  try {
    // Test cases are loaded only once the slot is granted, so a long queue does not hold every team's inputs in memory.
    const queued = await inJudgeQueue(registrationId, "submit", async (arrivedAt) => {
      const { data: cases } = await admin
        .from("cp_test_cases")
        .select("id, ordinal, input, expected_output, is_sample")
        .eq("problem_id", problem.id)
        .order("ordinal");
      return { summary: cases?.length ? await judge(parsed.data, problem, cases) : null, arrivedAt };
    });
    if (!queued.ok) {
      await releaseClaim();
      return { ok: false, message: queued.reason === "full" ? "cp.errors.queueFull" : "cp.errors.judgeUnavailable" };
    }
    judged = queued.value;
  } catch (error) {
    await releaseClaim();
    return { ok: false, message: error instanceof Judge0Error ? "cp.errors.judgeUnavailable" : "errors.generic" };
  }
  const { summary, arrivedAt } = judged;
  if (!summary) {
    await releaseClaim();
    return { ok: false, message: "cp.errors.notAvailable" };
  }

  const { data: submission, error } = await admin
    .from("cp_submissions")
    .insert({
      problem_id: problem.id,
      registration_id: registrationId,
      user_id: user.id,
      // Saved with its arrival time: the deadline and the order of a team's submissions count from when it arrived.
      created_at: arrivedAt,
      language: parsed.data.language,
      source_code: parsed.data.sourceCode,
      verdict: summary.verdict,
      passed: summary.passed,
      total: summary.total,
      max_time_ms: summary.maxTimeMs,
      max_memory_kb: summary.maxMemoryKb,
      compile_output: summary.compileOutput || null,
    })
    // The database scores it (cp_submissions_score): +points, 0 or -penalty, and whether it was already solved.
    .select("id, score, already_solved")
    .single();
  if (error) {
    if (error.message.startsWith("The contest is not running")) return { ok: false, message: "cp.errors.notLive" };
    if (error.message.startsWith("This team has been disqualified")) return { ok: false, message: "cp.errors.disqualified" };
    if (error.message.startsWith("This team is not in the final")) return { ok: false, message: "cp.errors.notFinalist" };
    if (error.message.startsWith("This problem is not part of the current round")) return { ok: false, message: "cp.errors.notAvailable" };
    if (error.message.startsWith("The contest time is over")) return { ok: false, message: "cp.errors.timeUp" };
    return { ok: false, message: "errors.generic" };
  }

  await admin.from("cp_submission_results").insert(
    summary.tests.map((t) => ({
      submission_id: submission.id,
      test_case_id: t.testCaseId,
      verdict: t.verdict,
      time_ms: t.timeMs,
      memory_kb: t.memoryKb,
      message: t.isSample ? t.stderr || null : null,
    })),
  );

  const { count } = await admin
    .from("cp_submissions")
    .select("id", { count: "exact", head: true })
    .eq("registration_id", registrationId)
    .eq("problem_id", problem.id);

  refresh();
  return {
    ok: true,
    data: {
      ...summary,
      submissionId: submission.id,
      score: Number(submission.score),
      alreadySolved: submission.already_solved,
      points: problem.points,
      previousBestTimeMs: best?.solved ? best.best_time_ms : null,
      submissionNumber: count ?? null,
    },
  };
}
