import { isJudgeFailure } from "../judge0/verdict.ts";
import type { CpVerdict, NoteFormat, ResultNote, SubmissionOutcome, TestOutcome } from "@/types/cp";

const PANEL = "cp.contest.panel";

// The exit code a signal gives (128 + its number). Other crashes carry no code we could name for a hidden test.
const EXIT_CODE: Partial<Record<CpVerdict, string>> = {
  runtime_error_sigsegv: "139 (Segmentation fault)",
  runtime_error_sigfpe: "136 (Floating point exception)",
  runtime_error_sigabrt: "134 (Aborted)",
  runtime_error_sigxfsz: "153 (File size limit exceeded)",
};

// ["#6", "#8"] or, from three in a row, ["#7–#10"].
export function testList(ordinals: number[]): string[] {
  const groups: number[][] = [];
  for (const n of [...ordinals].sort((a, b) => a - b)) {
    const last = groups.at(-1);
    if (last && last.at(-1) === n - 1) last.push(n);
    else groups.push([n]);
  }
  return groups.flatMap((g) => (g.length > 2 ? [`#${g[0]}–#${g.at(-1)}`] : g.map((n) => `#${n}`)));
}

// "hidden test #6 and #8"
function where(tests: TestOutcome[], format: NoteFormat): string {
  const samples = tests.filter((test) => test.isSample).length;
  const kind = samples === 0 ? "hidden" : samples === tests.length ? "sample" : "mixed";
  return format.where(kind, testList(tests.map((test) => test.ordinal)));
}

// Why it failed, from the verdict of the whole result (the first test that did not pass).
function reason(outcome: SubmissionOutcome, format: NoteFormat): ResultNote {
  const failed = outcome.tests.filter((test) => test.verdict === outcome.verdict);
  if (outcome.verdict === "wrong_answer") {
    const sample = failed.find((test) => test.isSample);
    if (sample) return { key: `${PANEL}.wrongSample`, params: { test: sample.ordinal } };
    return { key: `${PANEL}.wrongHidden`, params: { where: where(failed, format) } };
  }
  if (outcome.verdict === "time_limit_exceeded") {
    return { key: `${PANEL}.timeLimit`, params: { limit: format.timeLimit, where: where(failed, format) } };
  }
  if (outcome.verdict === "memory_limit_exceeded") {
    return { key: `${PANEL}.memoryLimit`, params: { limit: format.memoryLimit, where: where(failed, format) } };
  }
  const code = EXIT_CODE[outcome.verdict];
  if (code) return { key: `${PANEL}.runtimeError`, params: { where: where(failed, format), code } };
  return { key: `${PANEL}.runtimeErrorPlain`, params: { where: where(failed, format) } };
}

// The sentences under a result: why it failed and what it did to the team score. bestPoints is the team's score on this
// problem; format turns numbers into the page's language.
export function resultNotes(outcome: SubmissionOutcome, bestPoints: number | null, format: NoteFormat): ResultNote[] {
  const { verdict, score, points } = outcome;
  if (isJudgeFailure(verdict)) return [{ key: `${PANEL}.judgeError` }];

  if (outcome.submissionId === null) {
    if (verdict === "compilation_error") return [{ key: `${PANEL}.runCompileNote` }];
    if (verdict === "accepted") return [{ key: `${PANEL}.runNoteSubmit` }];
    // The expected and actual output are shown right above, so a wrong answer needs no more words.
    if (verdict === "wrong_answer") return [{ key: `${PANEL}.runUnchanged` }];
    return [reason(outcome, format), { key: `${PANEL}.runUnchanged` }];
  }

  if (verdict === "accepted") {
    if (outcome.alreadySolved) {
      const best = outcome.previousBestTimeMs;
      if (best === null || outcome.maxTimeMs === null) return [{ key: `${PANEL}.noPenalty` }];
      return outcome.maxTimeMs < best
        ? [{ key: `${PANEL}.solvedFaster`, params: { before: format.seconds(best), after: format.seconds(outcome.maxTimeMs) } }]
        : [{ key: `${PANEL}.solvedNotFaster`, params: { best: format.seconds(best) } }];
    }
    if (score > 0) return [{ key: `${PANEL}.scoreUpFull`, params: { points: format.score(score), max: format.score(points) } }];
    return [{ key: `${PANEL}.noPenalty` }];
  }

  // A build that failed is already named above its compiler message.
  const compileFailed = verdict === "compilation_error";
  const why = compileFailed ? [] : [reason(outcome, format)];
  if (score > 0) {
    const value = format.score((points * outcome.passed) / outcome.total);
    return [...why, { key: `${PANEL}.scoreUpPartial`, params: { points: format.score(score), value, max: format.score(points) } }];
  }
  if (score < 0) return [...why, { key: `${PANEL}.scoreDown`, params: { penalty: format.score(-score) } }];
  if (!compileFailed && bestPoints !== null && bestPoints > 0) {
    return [...why, { key: `${PANEL}.notBetter`, params: { best: format.score(bestPoints), max: format.score(points) } }];
  }
  return [...why, { key: `${PANEL}.noPenalty` }];
}
