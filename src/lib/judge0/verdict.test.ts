import { test } from "node:test";
import assert from "node:assert/strict";
import { overallVerdict, rerunJudgeFailures, verdictFor } from "./verdict.ts";
import type { Judge0Result } from "../../types/cp.ts";

function makeResult(overrides: Partial<Judge0Result>): Judge0Result {
  return {
    statusId: 3,
    timeSeconds: 0.05,
    memoryKb: 4096,
    stdout: "42\n",
    stderr: "",
    compileOutput: "",
    message: "",
    ...overrides,
  };
}

test("verdictFor detects cgroup OOM kill as memory_limit_exceeded", () => {
  const result = makeResult({
    statusId: 11,
    memoryKb: 65536,
    stdout: "",
    stderr: "run: line 1: 3 Killed ./a.out\n",
    message: "Exited with error status 137",
  });
  assert.equal(verdictFor(result, "42", 65536), "memory_limit_exceeded");
});

test("verdictFor detects single-shot allocation errors as memory_limit_exceeded", () => {
  const cppBadAlloc = makeResult({
    statusId: 11,
    memoryKb: 29112,
    stdout: "",
    stderr: "terminate called after throwing an instance of 'std::bad_alloc'\n",
  });
  const pyMemoryError = makeResult({
    statusId: 11,
    memoryKb: 6848,
    stdout: "",
    stderr: "Traceback (most recent call last):\n  File \"script.py\", line 1\nMemoryError\n",
  });
  const javaOom = makeResult({
    statusId: 11,
    memoryKb: 40960,
    stdout: "",
    stderr: "Exception in thread \"main\" java.lang.OutOfMemoryError: Java heap space\n",
  });

  assert.equal(verdictFor(cppBadAlloc, "42", 262144), "memory_limit_exceeded");
  assert.equal(verdictFor(pyMemoryError, "42", 262144), "memory_limit_exceeded");
  assert.equal(verdictFor(javaOom, "42", 262144), "memory_limit_exceeded");
});

test("verdictFor keeps normal runtime errors, TLE, WA, and AC intact", () => {
  const nzec = makeResult({ statusId: 11, memoryKb: 12000, stdout: "", stderr: "ZeroDivisionError: division by zero\n" });
  const tleAtLimit = makeResult({ statusId: 5, memoryKb: 65536, stdout: "" });
  const acAtLimit = makeResult({ statusId: 3, memoryKb: 65536, stdout: "42\n" });
  const wa = makeResult({ statusId: 3, memoryKb: 4096, stdout: "41\n" });

  assert.equal(verdictFor(nzec, "42", 262144), "runtime_error_nzec");
  assert.equal(verdictFor(tleAtLimit, "42", 65536), "time_limit_exceeded");
  assert.equal(verdictFor(acAtLimit, "42", 65536), "accepted");
  assert.equal(verdictFor(wa, "42", 262144), "wrong_answer");
});

test("verdictFor names the signal that crashed a C++ program", () => {
  const crash = (code: number) => verdictFor(makeResult({ statusId: 11, stdout: "", message: `Exited with error status ${code}` }), "42", 262144);
  assert.equal(crash(139), "runtime_error_sigsegv");
  assert.equal(crash(136), "runtime_error_sigfpe");
  assert.equal(crash(134), "runtime_error_sigabrt");
  assert.equal(crash(1), "runtime_error_nzec");
});

test("overallVerdict takes the first failed test, but a judge failure anywhere wins", () => {
  assert.equal(overallVerdict(["accepted", "accepted"]), "accepted");
  assert.equal(overallVerdict(["accepted", "time_limit_exceeded", "wrong_answer"]), "time_limit_exceeded");
  assert.equal(overallVerdict(["accepted", "wrong_answer", "internal_error"]), "internal_error");
});

test("rerunJudgeFailures runs only the tests Judge0 failed once more, and keeps the first results if that fails", async () => {
  const first = [makeResult({ stdout: "a" }), makeResult({ statusId: 13 }), makeResult({ statusId: 5 }), makeResult({ statusId: 14 })];
  const asked: number[][] = [];
  const again = await rerunJudgeFailures(first, async (indexes) => {
    asked.push(indexes);
    return [makeResult({ stdout: "b" }), makeResult({ statusId: 13 })];
  });
  assert.deepEqual(asked, [[1, 3]]);
  assert.deepEqual(again.map((r) => [r.statusId, r.stdout]), [[3, "a"], [3, "b"], [5, "42\n"], [13, "42\n"]]);

  assert.deepEqual(await rerunJudgeFailures(first, async () => Promise.reject(new Error("down"))), first);
  await rerunJudgeFailures([makeResult({ statusId: 11 })], async () => assert.fail("nothing to rerun"));
});
