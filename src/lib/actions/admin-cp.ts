"use server";

import { refresh } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isAdmin, NOT_ADMIN } from "@/lib/data/auth";
import { countSubmissionsBeingJudged } from "@/lib/data/cp";
import { databaseErrorMessage, errorState, fieldErrorState, successState } from "@/lib/form";
import { inJudgeQueue } from "@/lib/cp/judge-queue";
import { Judge0Error, runOnJudge0 } from "@/lib/judge0/server";
import { contestStatusSchema, finalistsSchema, leaderboardFreezeSchema, problemImageSchema, problemSchema, sessionSchema, validateTestCasesSchema } from "@/lib/validations/cp";
import { CP_PROBLEM_IMAGES_FOLDER, CP_TEST_FILES_FOLDER, deleteAsset, publicImageUrl, readTestCaseFile, signUpload, uploadErrorKey, verifyUpload } from "@/lib/cloudinary/server";
import { PROBLEM_IMAGE_FORMATS_ALLOWED, PROBLEM_IMAGE_MAX_BYTES } from "@/lib/upload-limits";
import { uuidSchema } from "@/lib/validations/admin";
import type { ActionResult, FieldErrors, FormState } from "@/types";
import type { CloudinaryUploadSignature } from "@/types/cloudinary";
import type { CpLanguage, CpSessionStatus, ProblemInput, TestCaseInputRef, TestCaseValidationResult, ValidateTestCasesInput } from "@/types/cp";

// Uploaded .txt test files, read on the server so a large test case never passes through the request.
async function readTestFiles(publicIds: string[]): Promise<{ ok: true; texts: Map<string, string> } | { ok: false; message: string }> {
  const texts = new Map<string, string>();
  for (const publicId of publicIds) {
    const file = await readTestCaseFile(publicId);
    if (!file.ok) return { ok: false, message: file.reason === "tooLarge" ? "admin.cp.form.testFileTooLarge" : "admin.cp.form.testFileMissing" };
    texts.set(publicId, file.text);
  }
  return { ok: true, texts };
}

// The real input of each test case: its uploaded file, the saved text of a kept large case, or the typed text.
async function resolveInputs(problemId: string | undefined, cases: TestCaseInputRef[], texts: Map<string, string>): Promise<string[]> {
  const keptIds = cases.filter((t) => t.keepInput && !t.inputFile && t.id).map((t) => t.id!);
  const kept = new Map<string, string>();
  if (keptIds.length > 0 && problemId) {
    const supabase = await createSupabaseServerClient();
    const { data: rows } = await supabase.from("cp_test_cases").select("id, input").eq("problem_id", problemId).in("id", keptIds).throwOnError();
    for (const row of rows) kept.set(row.id, row.input);
  }
  return cases.map((t) => (t.inputFile ? (texts.get(t.inputFile) ?? "") : t.keepInput && t.id && kept.has(t.id) ? kept.get(t.id)! : t.input));
}

async function runInputValidator(language: CpLanguage, validatorCode: string, inputs: string[]): Promise<TestCaseValidationResult[]> {
  // In the same queue as the teams' Runs and Submits, so checking a problem during a contest does not slow them down.
  const queued = await inJudgeQueue(null, "run", () =>
    runOnJudge0(
      inputs.map((stdin) => ({
        sourceCode: validatorCode,
        language,
        stdin,
        cpuTimeLimitSeconds: 5,
        memoryLimitKb: 262144,
      })),
    ),
  );
  if (!queued.ok) throw new Judge0Error(`Judge queue: ${queued.reason}`);

  return queued.value.map((r, index) => {
    if (r.statusId === 3) return { index, valid: true, error: null };
    const detail = (r.compileOutput || r.stderr || r.message || `Status ${r.statusId}`).trim();
    return { index, valid: false, error: detail.slice(0, 500) };
  });
}

export async function validateTestCases(input: ValidateTestCasesInput): Promise<ActionResult<TestCaseValidationResult[]>> {
  if (!(await isAdmin())) return { ok: false, message: NOT_ADMIN };
  const parsed = validateTestCasesSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };
  const { problemId, testCases } = parsed.data;

  // The files stay on Cloudinary: saving the problem reads them again.
  const files = await readTestFiles(testCases.flatMap((t) => (t.inputFile ? [t.inputFile] : [])));
  if (!files.ok) return { ok: false, message: files.message };

  try {
    const inputs = await resolveInputs(problemId, testCases, files.texts);
    const results = await runInputValidator(parsed.data.validatorLanguage, parsed.data.validatorCode, inputs);
    const failed = results.find((r) => !r.valid);
    return {
      ok: true,
      data: results,
      message: failed ? "admin.cp.validatorFailed" : "admin.cp.validatorPassed",
    };
  } catch (error) {
    return { ok: false, message: error instanceof Judge0Error ? "cp.errors.judgeUnavailable" : "errors.generic" };
  }
}

// Saves a problem and replaces its test cases in one transaction (admin_save_problem).
export async function saveProblem(input: ProblemInput): Promise<ActionResult<{ id: string }> & { fieldErrors?: FieldErrors }> {
  if (!(await isAdmin())) return { ok: false, message: NOT_ADMIN };
  const parsed = problemSchema.safeParse(input);
  if (!parsed.success) {
    const state = fieldErrorState(parsed.error);
    return { ok: false, message: state.message!, fieldErrors: state.fieldErrors };
  }
  const p = parsed.data;
  const validatorCode = p.validatorCode.trim();
  const validatorLanguage = validatorCode ? (p.validatorLanguage ?? "python") : null;

  const files = p.testCases.flatMap((t) => [t.inputFile, t.outputFile]).filter((f): f is string => !!f);
  const read = await readTestFiles(files);
  if (!read.ok) return { ok: false, message: read.message };
  const texts = read.texts;

  const supabase = await createSupabaseServerClient();

  if (validatorCode && validatorLanguage) {
    try {
      const results = await runInputValidator(validatorLanguage, validatorCode, await resolveInputs(p.id, p.testCases, texts));
      const failed = results.find((r) => !r.valid);
      if (failed) {
        return {
          ok: false,
          message: "admin.cp.validatorFailedCase",
          params: { n: failed.index + 1, reason: failed.error ?? "Invalid input" },
        };
      }
    } catch (error) {
      return { ok: false, message: error instanceof Judge0Error ? "cp.errors.judgeUnavailable" : "errors.generic" };
    }
  }

  const { data, error } = await supabase.rpc("admin_save_problem", {
    p_problem: {
      id: p.id,
      // The version the form was opened with; the database refuses to overwrite a newer one.
      updated_at: p.updatedAt,
      competition_id: p.competitionId,
      round: p.round,
      level: p.level,
      difficulty: p.difficulty,
      title: p.title,
      statement: p.statement,
      input_format: p.inputFormat,
      output_format: p.outputFormat,
      constraints: p.constraints,
      title_en: p.titleEn,
      statement_en: p.statementEn,
      input_format_en: p.inputFormatEn,
      output_format_en: p.outputFormatEn,
      constraints_en: p.constraintsEn,
      time_limit_ms: p.timeLimitsMs.cpp,
      memory_limit_kb: p.memoryLimitsKb.cpp,
      time_limits_ms: p.timeLimitsMs,
      memory_limits_kb: p.memoryLimitsKb,
      points: p.points,
      is_published: p.isPublished,
      validator_language: validatorLanguage,
      validator_code: validatorCode,
      max_code_bytes: p.maxCodeBytes ?? null,
      forbidden_patterns: p.forbiddenPatterns,
    },
    p_test_cases: p.testCases.map((t) => ({
      input: t.inputFile ? texts.get(t.inputFile) : t.input,
      expected_output: t.outputFile ? texts.get(t.outputFile) : t.expectedOutput,
      is_sample: t.isSample,
      keep_id: t.id,
      keep_input: t.keepInput && !t.inputFile,
      keep_output: t.keepOutput && !t.outputFile,
    })),
  });
  if (error) return { ok: false, message: databaseErrorMessage(error) };

  // The text is in the database now; the uploaded files are not needed any more.
  await Promise.all(files.map((publicId) => deleteAsset(publicId, "authenticated", "raw")));

  refresh();
  return { ok: true, data: { id: data }, message: "admin.cp.problemSaved" };
}

export async function deleteProblem(problemId: string): Promise<ActionResult> {
  if (!(await isAdmin())) return { ok: false, message: NOT_ADMIN };
  const id = uuidSchema.safeParse(problemId);
  if (!id.success) return { ok: false, message: "errors.invalidRequest" };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("cp_problems").delete().eq("id", id.data);
  if (error) return { ok: false, message: databaseErrorMessage(error) };

  refresh();
  return { ok: true, data: undefined, message: "admin.cp.problemDeleted" };
}

export async function updateSessionSettings(_prev: FormState, formData: FormData): Promise<FormState> {
  if (!(await isAdmin())) return errorState(NOT_ADMIN);
  const parsed = sessionSchema.safeParse({
    competitionId: formData.get("competitionId"),
    updatedAt: formData.get("updatedAt"),
    scheduledStartAt: formData.get("scheduledStartAt") ?? "",
    durationHours: formData.get("durationHours") || 0,
    durationMinutes: formData.get("durationMinutes") || 0,
    durationSeconds: formData.get("durationSeconds") || 0,
    cooldownSeconds: formData.get("cooldownSeconds"),
    wrongPenalty: formData.get("wrongPenalty"),
    penalizeCompileError: formData.get("penalizeCompileError") === "on",
  });
  if (!parsed.success) return fieldErrorState(parsed.error);

  const supabase = await createSupabaseServerClient();
  const { data: saved, error } = await supabase
    .from("cp_sessions")
    .update({
      scheduled_start_at: parsed.data.scheduledStartAt,
      // While the contest runs, the cp_sessions_set_end trigger moves the end time to match.
      duration_seconds: parsed.data.duration,
      submission_cooldown_seconds: parsed.data.cooldownSeconds,
      // Applies to submissions from now on; earlier ones keep the score they got.
      wrong_penalty: parsed.data.wrongPenalty,
      penalize_compile_error: parsed.data.penalizeCompileError,
    })
    .eq("competition_id", parsed.data.competitionId)
    // Every field is written, so saving from an older page would put back e.g. the duration another admin just changed.
    .eq("updated_at", parsed.data.updatedAt)
    .select("competition_id");
  if (error) return errorState(databaseErrorMessage(error));

  refresh();
  return saved.length > 0 ? successState("admin.cp.settingsSaved") : errorState("errors.changedElsewhereLoaded");
}

// Start / pause / resume / end / reset the contest. Participants' pages react through Realtime on cp_sessions.
// `from` is the status the admin's page showed: "Resume" pressed just after another admin ended the contest would
// otherwise start a new run and delete the finalists.
export async function setContestStatus(competitionId: string, from: CpSessionStatus, to: CpSessionStatus): Promise<ActionResult> {
  if (!(await isAdmin())) return { ok: false, message: NOT_ADMIN };
  const parsed = contestStatusSchema.safeParse({ competitionId, from, to });
  if (!parsed.success) return { ok: false, message: "errors.invalidRequest" };

  const supabase = await createSupabaseServerClient();
  const { data: before, error: readError } = await supabase
    .from("cp_sessions")
    .select("duration_seconds, round")
    .eq("competition_id", competitionId)
    .maybeSingle();
  if (readError) return { ok: false, message: databaseErrorMessage(readError) };
  // A fresh start needs a duration: the timer and the automatic end are based on it.
  if (to === "live" && from !== "paused" && !before?.duration_seconds) {
    return { ok: false, message: "admin.cp.durationRequired" };
  }
  // The cp_sessions_prepare trigger handles the timestamps (and pushes the scheduled end back on resume).
  // A reset or a new start after the end is a new run: the freeze and the finalists of the previous run must not carry
  // over. In the final the finalists stay, they are the teams that may enter.
  const newRun = to === "scheduled" || (to === "live" && from === "ended");
  const newPreliminary = newRun && before?.round === "preliminary";
  const { data: changed, error } = await supabase
    .from("cp_sessions")
    .update({ status: to, ...(newRun && { leaderboard_frozen_at: null }), ...(newPreliminary && { finalists_announced_at: null }) })
    .eq("competition_id", competitionId)
    .eq("status", from)
    .select("competition_id");
  if (error) return { ok: false, message: databaseErrorMessage(error) };
  if (changed.length === 0) {
    refresh();
    return { ok: false, message: "admin.cp.statusChanged" };
  }
  if (newPreliminary) {
    const { error: finalistsError } = await supabase.from("cp_finalists").delete().eq("competition_id", competitionId);
    if (finalistsError) return { ok: false, message: databaseErrorMessage(finalistsError) };
  }

  refresh();
  const resumed = to === "live" && from === "paused";
  const message = resumed
    ? "admin.cp.resumed"
    : { live: "admin.cp.started", paused: "admin.cp.pausedDone", ended: "admin.cp.ended", scheduled: "admin.cp.resetDone" }[to];
  return { ok: true, data: undefined, message };
}

// Freeze: participants see no standings from this moment (a trigger keeps a snapshot of them)
// while scoring goes on. Unfreeze: they see the live standings again. Admins always see live scores.
export async function setLeaderboardFrozen(competitionId: string, frozen: boolean): Promise<ActionResult> {
  if (!(await isAdmin())) return { ok: false, message: NOT_ADMIN };
  const parsed = leaderboardFreezeSchema.safeParse({ competitionId, frozen });
  if (!parsed.success) return { ok: false, message: "errors.invalidRequest" };

  const supabase = await createSupabaseServerClient();
  const update = supabase
    .from("cp_sessions")
    .update({ leaderboard_frozen_at: parsed.data.frozen ? new Date().toISOString() : null })
    .eq("competition_id", parsed.data.competitionId);
  // Freezing a frozen leaderboard again (from an older page) would replace the standings that were kept.
  const { error } = await (parsed.data.frozen ? update.is("leaderboard_frozen_at", null) : update);
  if (error) return { ok: false, message: databaseErrorMessage(error) };

  refresh();
  return { ok: true, data: undefined, message: parsed.data.frozen ? "admin.cp.leaderboardFrozenDone" : "admin.cp.leaderboardUnfrozenDone" };
}

// ----- Final round -----

// Replaces the competition's finalists with the picked teams.
export async function saveFinalists(competitionId: string, registrationIds: string[]): Promise<ActionResult> {
  if (!(await isAdmin())) return { ok: false, message: NOT_ADMIN };
  const parsed = finalistsSchema.safeParse({ competitionId, registrationIds });
  if (!parsed.success) return { ok: false, message: "errors.invalidRequest" };
  const { competitionId: id, registrationIds: ids } = parsed.data;

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("cp_save_finalists", { p_competition_id: id, p_registration_ids: ids });
  if (error) return { ok: false, message: databaseErrorMessage(error) };

  refresh();
  return { ok: true, data: undefined, message: "admin.cp.final.saved" };
}

// Lets the teams see whether they made the final (/cp/result), or hides it again.
export async function setFinalistsAnnounced(competitionId: string, announced: boolean): Promise<ActionResult> {
  if (!(await isAdmin())) return { ok: false, message: NOT_ADMIN };
  const id = uuidSchema.safeParse(competitionId);
  if (!id.success) return { ok: false, message: "errors.invalidRequest" };

  const supabase = await createSupabaseServerClient();
  const update = supabase
    .from("cp_sessions")
    .update({ finalists_announced_at: announced ? new Date().toISOString() : null })
    .eq("competition_id", id.data);
  // Announced on a contest another admin had just restarted, every team would read "not through" as soon as it ends.
  const { data, error } = await (announced ? update.eq("round", "preliminary").eq("status", "ended") : update).select("competition_id");
  if (error) return { ok: false, message: databaseErrorMessage(error) };

  refresh();
  if (data.length === 0) return { ok: false, message: "admin.cp.statusChanged" };
  return { ok: true, data: undefined, message: announced ? "admin.cp.final.announcedDone" : "admin.cp.final.hiddenDone" };
}

// Archives the preliminary standings, resets every score and moves the session to the final (cp_start_final).
export async function startFinalRound(competitionId: string): Promise<ActionResult> {
  if (!(await isAdmin())) return { ok: false, message: NOT_ADMIN };
  const id = uuidSchema.safeParse(competitionId);
  if (!id.success) return { ok: false, message: "errors.invalidRequest" };

  // The final clears the scores and refuses preliminary submissions, so one still being judged would be lost.
  if ((await countSubmissionsBeingJudged(id.data)) > 0) return { ok: false, message: "admin.cp.final.stillJudging" };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("cp_start_final", { p_competition_id: id.data });
  if (error) return { ok: false, message: databaseErrorMessage(error) };

  refresh();
  return { ok: true, data: undefined, message: "admin.cp.final.started" };
}

// Signs a direct browser upload of a test case .txt (admins only). Private: hidden test data never gets a public URL.
export async function getTestCaseUploadSignature(): Promise<ActionResult<CloudinaryUploadSignature>> {
  if (!(await isAdmin())) return { ok: false, message: NOT_ADMIN };
  return { ok: true, data: signUpload(CP_TEST_FILES_FOLDER, "authenticated", "", "raw") };
}

// Signs a direct browser upload of an image for a problem statement (admins only).
export async function getProblemImageUploadSignature(): Promise<ActionResult<CloudinaryUploadSignature>> {
  if (!(await isAdmin())) return { ok: false, message: NOT_ADMIN };
  return { ok: true, data: signUpload(CP_PROBLEM_IMAGES_FOLDER, "upload", PROBLEM_IMAGE_FORMATS_ALLOWED.join(",")) };
}

// Checks the uploaded image on Cloudinary (folder, real format and size) and returns the URL the statement embeds.
// shortcut: an image removed from a statement stays on Cloudinary; add a cleanup if the folder grows large.
export async function confirmProblemImage(input: { publicId: string }): Promise<ActionResult<{ url: string }>> {
  if (!(await isAdmin())) return { ok: false, message: NOT_ADMIN };
  const parsed = problemImageSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "errors.uploadFailed" };
  const image = await verifyUpload(parsed.data.publicId, "upload", CP_PROBLEM_IMAGES_FOLDER, {
    maxBytes: PROBLEM_IMAGE_MAX_BYTES,
    formats: PROBLEM_IMAGE_FORMATS_ALLOWED,
  });
  if (!image.ok) return { ok: false, message: uploadErrorKey(image.reason) };
  return { ok: true, data: { url: publicImageUrl(parsed.data.publicId) } };
}
