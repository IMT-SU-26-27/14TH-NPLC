import { z } from "zod";
import { CP_MAX_TIME_LIMIT_MS } from "@/lib/cp/time-limit";
import { wibDateTime } from "@/lib/validations/admin";
import type { CpSessionStatus } from "@/types/cp";
import { Constants } from "@/types/database";

export const CP_LANGUAGES = ["python", "cpp", "java"] as const;

// Every test case is a separate Judge0 submission, so this is what multiplies the
// judge's load. A problem that needs more cases should pack several of them into one
// input (a leading `T`), which costs one job instead of ten.
export const CP_MAX_TEST_CASES = 10;
export const CP_DIFFICULTIES = ["easy", "medium", "hard"] as const;
export const CP_ROUNDS = Constants.public.Enums.cp_round;
// The guidebook's number of finalists, the default the picker suggests.
export const CP_FINALIST_COUNT = 15;

export const codeSubmissionSchema = z.object({
  problemId: z.uuid(),
  language: z.enum(CP_LANGUAGES),
  sourceCode: z
    .string()
    // A NUL or half an emoji (from a broken paste) cannot be saved, so the judged submission would be lost.
    .overwrite((v) => v.toWellFormed().replaceAll("\0", ""))
    .min(1, "cp.errors.emptyCode")
    .refine((v) => new TextEncoder().encode(v).length <= 65536, "cp.errors.codeTooLong"),
});

// A value is typed in (input / expectedOutput), an uploaded .txt (inputFile / outputFile, a Cloudinary public_id the
// server reads), or, for a saved value too large to send back, kept as it is (keepInput / keepOutput, with id).
export const testCaseSchema = z
  .object({
    id: z.uuid().optional(),
    input: z.string().max(2_000_000),
    expectedOutput: z.string().max(2_000_000),
    inputFile: z.string().trim().min(1).max(255).optional(),
    outputFile: z.string().trim().min(1).max(255).optional(),
    keepInput: z.boolean().default(false),
    keepOutput: z.boolean().default(false),
    isSample: z.boolean(),
  })
  .refine((t) => t.expectedOutput.length > 0 || !!t.outputFile || t.keepOutput, { path: ["expectedOutput"], message: "validation.expectedOutput" })
  .refine((t) => !(t.keepInput || t.keepOutput) || !!t.id, { path: ["id"], message: "errors.invalidRequest" });

export const problemSchema = z.object({
  id: z.uuid().optional(),
  // The version the form was opened with, so a save cannot overwrite somebody else's.
  updatedAt: z.string().optional(),
  competitionId: z.uuid(),
  level: z.coerce.number().int().min(1, "validation.atLeastOne").max(999),
  round: z.enum(CP_ROUNDS),
  difficulty: z.enum(CP_DIFFICULTIES),
  title: z.string().trim().min(1, "validation.title").max(120),
  statement: z.string().trim().min(1, "validation.statement"),
  inputFormat: z.string().trim().max(5000),
  outputFormat: z.string().trim().max(5000),
  constraints: z.string().trim().max(5000),
  // English version, optional: empty fields fall back to the Indonesian text for readers in English.
  titleEn: z.string().trim().max(120).default(""),
  statementEn: z.string().trim().default(""),
  inputFormatEn: z.string().trim().max(5000).default(""),
  outputFormatEn: z.string().trim().max(5000).default(""),
  constraintsEn: z.string().trim().max(5000).default(""),
  // Per-language limits (memory: Judge0 caps it at 512 MB).
  timeLimitsMs: z.object({
    cpp: z.coerce.number().int().min(100, "validation.timeLimit").max(CP_MAX_TIME_LIMIT_MS, "validation.timeLimit"),
    java: z.coerce.number().int().min(100, "validation.timeLimit").max(CP_MAX_TIME_LIMIT_MS, "validation.timeLimit"),
    python: z.coerce.number().int().min(100, "validation.timeLimit").max(CP_MAX_TIME_LIMIT_MS, "validation.timeLimit"),
  }),
  memoryLimitsKb: z.object({
    cpp: z.coerce.number().int().min(16384, "validation.memoryLimit").max(512000, "validation.memoryLimit"),
    java: z.coerce.number().int().min(16384, "validation.memoryLimit").max(512000, "validation.memoryLimit"),
    python: z.coerce.number().int().min(16384, "validation.memoryLimit").max(512000, "validation.memoryLimit"),
  }),
  points: z.coerce.number().int().min(1, "validation.atLeastOne").max(100000),
  isPublished: z.boolean(),
  validatorLanguage: z.enum(CP_LANGUAGES).nullable().optional(),
  validatorCode: z.string().max(65536).optional().default(""),
  maxCodeBytes: z.coerce.number().int().min(64).max(65536).nullable().optional(),
  forbiddenPatterns: z.array(z.string().trim().min(1).max(120)).max(30).optional().default([]),
  testCases: z.array(testCaseSchema).min(1, "validation.testCasesMin").max(CP_MAX_TEST_CASES, "validation.testCasesMax"),
});

// Inputs are sent the way saveProblem gets them (typed, an uploaded .txt, or kept by id), so both check the same text.
export const validateTestCasesSchema = z.object({
  problemId: z.uuid().optional(),
  validatorLanguage: z.enum(CP_LANGUAGES),
  validatorCode: z.string().trim().min(1, "admin.cp.validatorEmpty").max(65536),
  testCases: z
    .array(
      z.object({
        id: z.uuid().optional(),
        input: z.string().max(2_000_000),
        inputFile: z.string().trim().min(1).max(255).optional(),
        keepInput: z.boolean().default(false),
      }),
    )
    .min(1, "validation.testCasesMin")
    .max(CP_MAX_TEST_CASES, "validation.testCasesMax"),
});

export const problemImageSchema = z.object({
  publicId: z.string().trim().min(1).max(255),
});

export const finalistsSchema = z.object({
  competitionId: z.uuid(),
  registrationIds: z.array(z.uuid()).max(200),
});

export const sessionSchema = z
  .object({
    competitionId: z.uuid(),
    updatedAt: z.string(),
    scheduledStartAt: wibDateTime,
    durationHours: z.coerce.number().int("validation.wholeNumber").min(0, "validation.nonNegative").max(48, "validation.durationRange"),
    durationMinutes: z.coerce.number().int("validation.wholeNumber").min(0, "validation.nonNegative").max(59, "validation.minutesRange"),
    durationSeconds: z.coerce.number().int("validation.wholeNumber").min(0, "validation.nonNegative").max(59, "validation.minutesRange"),
    cooldownSeconds: z.coerce.number().int().min(0, "validation.nonNegative").max(600, "validation.cooldownMax"),
    wrongPenalty: z.coerce.number().int("validation.wholeNumber").min(0, "validation.nonNegative").max(1000, "validation.penaltyMax"),
    penalizeCompileError: z.boolean(),
  })
  .transform(({ durationHours, durationMinutes, durationSeconds, ...rest }) => ({
    ...rest,
    duration: durationHours * 3600 + durationMinutes * 60 + durationSeconds,
  }))
  .refine((v) => v.duration > 0 && v.duration <= 172800, { message: "validation.durationRequired", path: ["duration"] });

// The buttons of the contest control, by the status they are shown for.
const CP_STATUS_CHANGES: Record<CpSessionStatus, CpSessionStatus[]> = {
  scheduled: ["live"],
  live: ["paused", "ended"],
  paused: ["live", "ended"],
  ended: ["live", "scheduled"],
};
const sessionStatusSchema = z.enum(["scheduled", "live", "paused", "ended"]);
export const contestStatusSchema = z
  .object({ competitionId: z.uuid(), from: sessionStatusSchema, to: sessionStatusSchema })
  .refine(({ from, to }) => CP_STATUS_CHANGES[from].includes(to));

export const leaderboardFreezeSchema = z.object({
  competitionId: z.uuid(),
  frozen: z.boolean(),
});

export const CP_VERDICTS = Constants.public.Enums.cp_verdict;

// Admin submissions list. Filters live in the URL; bad values fall back to "no filter".
export const submissionFiltersSchema = z.object({
  competition: z.uuid().optional().catch(undefined),
  problem: z.uuid().optional().catch(undefined),
  team: z.uuid().optional().catch(undefined),
  verdict: z.enum(CP_VERDICTS).optional().catch(undefined),
  q: z
    .string()
    .trim()
    .max(100)
    .catch(""),
  page: z.coerce.number().int().min(1).catch(1),
});

// ----- Leaving the contest page (Admin -> CP -> Activity) -----

export const CP_FOCUS_KINDS = Constants.public.Enums.cp_focus_kind;
// Minimum length filter on the admin page, in seconds.
export const CP_FOCUS_MIN_SECONDS = [0, 5, 30, 120] as const;
// Warnings after which an admin may disqualify the team (Kenneth, 18 Nov 2026). Never automatic.
export const CP_FOCUS_WARNING_LIMIT = 3;
// Seconds outside fullscreen before it becomes a warning, for the countdown (the database decides: cp_focus_events).
export const CP_FULLSCREEN_GRACE_SECONDS = 30;

export const focusLeaveSchema = z.object({
  kind: z.enum(CP_FOCUS_KINDS),
  problemId: z.uuid().nullable(),
});

// No contest is longer than 48 hours (sessionSchema).
const awayMsSchema = z.number().int().min(0).max(172_800_000);
export const focusReturnSchema = z.object({
  id: z.uuid(),
  awayMs: awayMsSchema,
  // How long ago the participant came back, when the call had to wait.
  sinceReturnMs: awayMsSchema,
});

export const focusFiltersSchema = z.object({
  competition: z.uuid().optional().catch(undefined),
  team: z.uuid().optional().catch(undefined),
  kind: z.enum(CP_FOCUS_KINDS).optional().catch(undefined),
  min: z.coerce
    .number()
    .refine((v) => (CP_FOCUS_MIN_SECONDS as readonly number[]).includes(v))
    .catch(0),
});
