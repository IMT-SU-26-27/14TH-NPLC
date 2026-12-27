"use server";

import { randomUUID } from "node:crypto";
import { refresh } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getCurrentUser } from "@/lib/data/auth";
import { Judge0Error, runOnJudge0 } from "@/lib/judge0/server";
import { isJudgeFailure, overallVerdict, verdictFor } from "@/lib/judge0/verdict";
import { checkCodeConstraints } from "@/lib/cp/constraints";
import { withJudgeGate } from "@/lib/cp/judge-gate";
import { inJudgeQueue } from "@/lib/cp/judge-queue";
import { tryTwice } from "@/lib/cp/try-twice";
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
  // Open only while the migration is not applied yet (PGRST202: function not found). Any other error stops the request,
  // so a database under load does not drop the limit exactly when it is needed, and the team is not told to wait.
  if (error?.code === "PGRST202") return true;
  if (error) throw error;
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
            stderr: isJudgeFailure(verdict) ? "" : trim(r.stderr || r.message),
          }
        : {}),
    };
  });

  const passed = tests.filter((t) => t.verdict === "accepted").length;
  const times = tests.map((t) => t.timeMs).filter((v): v is number => v !== null);
  const memories = tests.map((t) => t.memoryKb).filter((v): v is number => v !== null);

  return {
    verdict: overallVerdict(tests.map((t) => t.verdict)),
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
  const [{ data: problem }, { data: access }] = await Promise.all([
    supabase
      .from("cp_problems")
      .select("id, competition_id, points, time_limit_ms, memory_limit_kb, time_limits_ms, memory_limits_kb, max_code_bytes, forbidden_patterns")
      .eq("id", problemId)
      .maybeSingle()
      .throwOnError(),
    supabase.rpc("cp_access").throwOnError(),
  ]);
  if (!problem) {
    // RLS hides every problem once the contest is paused or over, which is the real reason then.
    const live = user.role === "admin" || access?.some((r) => r.session_status === "live");
    return { error: live ? "cp.errors.notAvailable" : "cp.errors.notLive" } as const;
  }

  const row = access?.find((r) => r.competition_id === problem.competition_id);
  if (user.role !== "admin" && (!row || row.session_status !== "live")) return { error: "cp.errors.notLive" } as const;
  if (user.role !== "admin") {
    const [{ data: allowed }, { data: team }] = await Promise.all([
      // One device per team: a browser without the id (nil) only passes while no device holds the team.
      supabase.rpc("team_device_allows", {
        p_competition_id: problem.competition_id,
        p_device_id: (await readDeviceId()) ?? "00000000-0000-0000-0000-000000000000",
      }).throwOnError(),
      // Checked before Judge0: a team disqualified with its page still open must not keep using the judge.
      supabase.from("registrations").select("disqualified_at").eq("id", row!.registration_id).maybeSingle().throwOnError(),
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
  try {
    const user = await getCurrentUser();
    if (!user) return { ok: false, message: "errors.signInAgain" };
    return await withJudgeGate(`${user.id}:${kind}`, { ok: false, message: "cp.errors.judgeBusy" }, () => work(input, user));
  } catch (error) {
    // The database or Judge0 did not answer: say so, instead of a reason that sounds like the team's own fault.
    console.error(`[cp] ${kind} failed`, error);
    return { ok: false, message: error instanceof Judge0Error ? "cp.errors.judgeUnavailable" : "errors.generic" };
  }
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
    .order("ordinal")
    .throwOnError();
  if (!samples?.length) return { ok: false, message: "cp.errors.noSamples" };

  // Runs wait in the same queue as Submits: they use the same Judge0 workers.
  const queued = await inJudgeQueue(access.registrationId, "run", () => judge(parsed.data, access.problem, samples));
  if (!queued.ok) return { ok: false, message: queued.reason === "full" ? "cp.errors.queueFull" : "cp.errors.judgeUnavailable" };
  return {
    ok: true,
    data: {
      ...queued.value,
      submissionId: null,
      score: 0,
      alreadySolved: false,
      points: access.problem.points,
      previousBestTimeMs: null,
      submissionNumber: null,
    },
  };
}

// "Submit" button: every test case, scored and recorded for the team.
export async function submitSolution(input: CodeSubmissionInput): Promise<ActionResult<SubmissionOutcome>> {
  // Taken before any check: with 30 teams submitting at once the checks take seconds, and that must not cost the deadline.
  const arrivedAt = new Date();
  return gated("submit", (code, user) => submitSolutionNow(code, user, arrivedAt), input);
}

async function submitSolutionNow(input: CodeSubmissionInput, user: CurrentUser, arrivedAt: Date): Promise<ActionResult<SubmissionOutcome>> {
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
    admin.from("cp_sessions").select("submission_cooldown_seconds, scheduled_end_at").eq("competition_id", problem.competition_id).single().throwOnError(),
    // The best runtime before this submission, so a repeat Accepted can say whether it was faster.
    admin
      .from("cp_problem_scores")
      .select("solved, best_time_ms")
      .eq("registration_id", registrationId)
      .eq("problem_id", problem.id)
      .maybeSingle()
      .throwOnError(),
  ]);
  // Strict deadline on arrival; the database allows a short grace only for code already being judged.
  if (session.scheduled_end_at && arrivedAt >= new Date(session.scheduled_end_at)) {
    return { ok: false, message: "cp.errors.timeUp" };
  }
  // The cooldown counts from arrival: the claim spaces a team's submissions before any judging, and nothing checks it
  // again on save, because judging can take longer than the cooldown itself.
  const window = Math.max(session.submission_cooldown_seconds, SUBMIT_MIN_WINDOW_SECONDS);
  // Nothing was recorded when judging does not happen, so the team may try again at once. When the answer to the claim was
  // lost, only a claim made since then can be this request's own; an older one still holds the team's cooldown.
  let claimed = false;
  const askedAt = new Date().toISOString();
  const releaseClaim = () =>
    tryTwice(() =>
      admin
        .from("cp_judge_claims")
        .delete()
        .eq("registration_id", registrationId)
        .eq("kind", "submit")
        .gte("claimed_at", claimed ? "-infinity" : askedAt),
    );

  let queued;
  try {
    claimed = await claimJudge(registrationId, "submit", window);
    if (!claimed) {
      return { ok: false, message: "cp.errors.cooldown", params: { seconds: window } };
    }
    // Test cases are loaded only once the slot is granted, so a long queue does not hold every team's inputs in memory.
    queued = await inJudgeQueue(registrationId, "submit", async () => {
      const { data: cases } = await admin
        .from("cp_test_cases")
        .select("id, ordinal, input, expected_output, is_sample")
        .eq("problem_id", problem.id)
        .order("ordinal")
        .throwOnError();
      if (!cases.length) return null;
      const summary = await judge(parsed.data, problem, cases);
      // Saved before the slot is freed: once the queue is empty, the standings are final (countSubmissionsBeingJudged).
      const id = randomUUID();
      // The judging is done, so a dropped connection must not lose it. The fixed id keeps a second try from saving it
      // twice: 23505 means the first try did reach the database. A real refusal is refused again.
      let saved = await tryTwice(() =>
        admin
          .from("cp_submissions")
          .insert({
            id,
            problem_id: problem.id,
            registration_id: registrationId,
            user_id: user.id,
            // Saved with its arrival time: the deadline and the order of a team's submissions count from when it arrived.
            created_at: arrivedAt.toISOString(),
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
          .single(),
      );
      if (saved.error?.code === "23505") {
        saved = await tryTwice(() => admin.from("cp_submissions").select("id, score, already_solved").eq("id", id).single());
      }
      return { summary, saved };
    });
  } catch (error) {
    await releaseClaim();
    throw error;
  }
  if (!queued.ok) {
    await releaseClaim();
    return { ok: false, message: queued.reason === "full" ? "cp.errors.queueFull" : "cp.errors.judgeUnavailable" };
  }
  if (!queued.value) {
    await releaseClaim();
    return { ok: false, message: "cp.errors.notAvailable" };
  }
  const { summary, saved } = queued.value;
  const { data: submission, error } = saved;
  if (error) {
    if (error.message.startsWith("The contest is not running")) return { ok: false, message: "cp.errors.notLive" };
    if (error.message.startsWith("This team has been disqualified")) return { ok: false, message: "cp.errors.disqualified" };
    if (error.message.startsWith("This team is not in the final")) return { ok: false, message: "cp.errors.notFinalist" };
    if (error.message.startsWith("This problem is not part of the current round")) return { ok: false, message: "cp.errors.notAvailable" };
    if (error.message.startsWith("The contest time is over")) return { ok: false, message: "cp.errors.timeUp" };
    console.error("[cp] submission not saved", error.code, error.message);
    await releaseClaim();
    return { ok: false, message: "errors.generic" };
  }

  const { error: resultsError } = await admin.from("cp_submission_results").insert(
    summary.tests.map((t) => ({
      submission_id: submission.id,
      test_case_id: t.testCaseId,
      verdict: t.verdict,
      time_ms: t.timeMs,
      memory_kb: t.memoryKb,
      message: t.isSample ? t.stderr || null : null,
    })),
  );
  // The submission and its score are saved; only the detail per test is missing for the admin.
  if (resultsError) console.error("[cp] test results not saved", submission.id, resultsError.message);

  const [{ count }, { data: now }] = await Promise.all([
    admin
      .from("cp_submissions")
      .select("id", { count: "exact", head: true })
      .eq("registration_id", registrationId)
      .eq("problem_id", problem.id),
    admin.from("cp_sessions").select("status").eq("competition_id", problem.competition_id).single(),
  ]);

  // Judged after the contest ended: rendering the page again would send the team away before it can read this result.
  if (now?.status !== "ended") refresh();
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
