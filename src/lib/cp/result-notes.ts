import { isJudgeFailure } from "../judge0/verdict.ts";
import type { ResultNote, SubmissionOutcome, TestOutcome } from "@/types/cp";

const PANEL = "cp.contest.panel";

// "#6 and #8" or, from three in a row, "#7–#10". list joins them in the page's language.
export function testList(ordinals: number[], list: (items: string[]) => string): string {
  const groups: number[][] = [];
  for (const n of [...ordinals].sort((a, b) => a - b)) {
    const last = groups.at(-1);
    if (last && last.at(-1) === n - 1) last.push(n);
    else groups.push([n]);
  }
  return list(groups.flatMap((g) => (g.length > 2 ? [`#${g[0]}–#${g.at(-1)}`] : g.map((n) => `#${n}`))));
}

// Why it failed, from the verdict of the whole result (the first test that did not pass).
function reason(outcome: SubmissionOutcome, limit: string, list: (items: string[]) => string): ResultNote {
  const failed: TestOutcome[] = outcome.tests.filter((test) => test.verdict === outcome.verdict);
  if (outcome.verdict === "wrong_answer") {
    const sample = failed.find((test) => test.isSample);
    if (sample) return { key: `${PANEL}.wrongSample`, params: { test: sample.ordinal } };
    return { key: `${PANEL}.wrongHidden`, params: { tests: testList(failed.map((test) => test.ordinal), list) } };
  }
  if (outcome.verdict === "time_limit_exceeded") {
    return { key: `${PANEL}.timeLimit`, params: { limit, tests: testList(failed.map((test) => test.ordinal), list) } };
  }
  return { key: `cp.verdict.${outcome.verdict}.description` };
}

// The sentences under a result: why it failed and what it did to the team score. format turns numbers into the page's
// language; timeLimitMs is the problem's limit for the language used.
export function resultNotes(
  outcome: SubmissionOutcome,
  timeLimitMs: number,
  format: { seconds: (ms: number) => string; score: (value: number) => string; list: (items: string[]) => string },
): ResultNote[] {
  const { verdict, score, points } = outcome;
  if (isJudgeFailure(verdict)) return [{ key: `${PANEL}.judgeError` }];

  if (outcome.submissionId === null) {
    if (verdict === "compilation_error") return [{ key: `${PANEL}.compileFailed` }, { key: `${PANEL}.runUnchanged` }];
    if (verdict === "accepted") return [{ key: `${PANEL}.runNoteSubmit` }];
    return [reason(outcome, format.seconds(timeLimitMs), format.list), { key: `${PANEL}.runUnchanged` }];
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

  const why = verdict === "compilation_error" ? { key: `${PANEL}.compileFailedNoTests` } : reason(outcome, format.seconds(timeLimitMs), format.list);
  if (score > 0) {
    const value = format.score((points * outcome.passed) / outcome.total);
    return [why, { key: `${PANEL}.scoreUpPartial`, params: { points: format.score(score), value, max: format.score(points) } }];
  }
  if (score < 0) return [why, { key: `${PANEL}.scoreDown`, params: { penalty: format.score(-score) } }];
  return [why, { key: `${PANEL}.noPenalty` }];
}
