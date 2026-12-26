import assert from "node:assert/strict";
import { test } from "node:test";
import { resultNotes, testList } from "./result-notes.ts";
import type { CpVerdict, SubmissionOutcome } from "../../types/cp.ts";

const format = { seconds: (ms: number) => (ms / 1000).toFixed(2), score: String, list: (items: string[]) => items.join(", ") };

function outcome(verdicts: CpVerdict[], overrides: Partial<SubmissionOutcome> = {}): SubmissionOutcome {
  const passed = verdicts.filter((v) => v === "accepted").length;
  return {
    verdict: verdicts.find((v) => v !== "accepted") ?? "accepted",
    passed,
    total: verdicts.length,
    maxTimeMs: 210,
    maxMemoryKb: 18842,
    compileOutput: "",
    // The first test is the only sample.
    tests: verdicts.map((verdict, i) => ({ testCaseId: String(i), ordinal: i + 1, isSample: i === 0, verdict, timeMs: 10, memoryKb: 10 })),
    submissionId: "s",
    score: 0,
    alreadySolved: false,
    points: 100,
    previousBestTimeMs: null,
    submissionNumber: 1,
    ...overrides,
  };
}

const notes = (o: SubmissionOutcome) => resultNotes(o, 1000, format).map((n) => ({ key: n.key.split(".").slice(-1)[0], params: n.params }));

test("lists tests, with a range from three in a row", () => {
  assert.equal(testList([8, 6], format.list), "#6, #8");
  assert.equal(testList([7, 8, 9, 10], format.list), "#7–#10");
  assert.equal(testList([1, 2, 4], format.list), "#1, #2, #4");
});

test("first Accepted says how much the score went up", () => {
  assert.deepEqual(notes(outcome(["accepted", "accepted"], { score: 20 })), [{ key: "scoreUpFull", params: { points: "20", max: "100" } }]);
});

test("a repeat Accepted compares with the best runtime", () => {
  const again = { alreadySolved: true };
  assert.equal(notes(outcome(["accepted"], { ...again, previousBestTimeMs: 300 }))[0].key, "solvedFaster");
  assert.equal(notes(outcome(["accepted"], { ...again, previousBestTimeMs: 210 }))[0].key, "solvedNotFaster");
});

test("a partly correct answer names the hidden tests and the new score", () => {
  assert.deepEqual(notes(outcome(["accepted", "wrong_answer"], { score: 50 })), [
    { key: "wrongHidden", params: { tests: "#2" } },
    { key: "scoreUpPartial", params: { points: "50", value: "50", max: "100" } },
  ]);
});

test("a failed sample is named before hidden tests", () => {
  assert.deepEqual(notes(outcome(["wrong_answer", "wrong_answer"]))[0], { key: "wrongSample", params: { test: 1 } });
});

test("a time limit names the limit of the language", () => {
  assert.deepEqual(notes(outcome(["accepted", "time_limit_exceeded"]))[0], { key: "timeLimit", params: { limit: "1.00", tests: "#2" } });
});

test("a judge failure and a Run never mention a score change", () => {
  assert.deepEqual(notes(outcome(["internal_error"])).map((n) => n.key), ["judgeError"]);
  assert.deepEqual(notes(outcome(["accepted"], { submissionId: null })).map((n) => n.key), ["runNoteSubmit"]);
  assert.deepEqual(notes(outcome(["compilation_error"], { submissionId: null })).map((n) => n.key), ["compileFailed", "runUnchanged"]);
});
