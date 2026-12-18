import { test } from "node:test";
import assert from "node:assert/strict";
import { verdictFor } from "./verdict.ts";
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
