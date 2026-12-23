import { outputsMatch } from "./output.ts";
import type { CpVerdict, Judge0Result } from "../../types/cp.ts";

// Judge0 status id -> our verdict (see docs/judge0-errors.md).
const STATUS_VERDICT: Record<number, CpVerdict> = {
  3: "accepted",
  4: "wrong_answer",
  5: "time_limit_exceeded",
  6: "compilation_error",
  7: "runtime_error_sigsegv",
  8: "runtime_error_sigxfsz",
  9: "runtime_error_sigfpe",
  10: "runtime_error_sigabrt",
  11: "runtime_error_nzec",
  12: "runtime_error_other",
  13: "internal_error",
  14: "exec_format_error",
};

// A crashed C++ program is reported as status 11 with the shell's exit code: 128 + the signal that killed it.
const SIGNAL_VERDICT: Record<string, CpVerdict> = {
  "134": "runtime_error_sigabrt",
  "136": "runtime_error_sigfpe",
  "139": "runtime_error_sigsegv",
};

// Judge0 has no dedicated MLE status: cgroup OOM kills return runtime error (typically NZEC, exit 137)
// with memory >= limit, while single-shot huge allocations abort before reaching RSS limit with these errors.
const MEMORY_ERROR_PATTERN = /\b(?:std::bad_alloc|MemoryError|OutOfMemoryError)\b/;

// Judge0 itself failed: the player's result is unknown.
export function isJudgeFailure(verdict: CpVerdict): boolean {
  return verdict === "internal_error" || verdict === "exec_format_error";
}

function isRuntimeError(statusId: number): boolean {
  return statusId >= 7 && statusId <= 12;
}

function statusVerdict(result: Judge0Result): CpVerdict {
  const exitCode = result.statusId === 11 ? /^Exited with error status (\d+)/.exec(result.message)?.[1] : undefined;
  return SIGNAL_VERDICT[exitCode ?? ""] ?? STATUS_VERDICT[result.statusId] ?? "internal_error";
}

// Runs only the tests that Judge0 itself failed once more: one such test makes the whole submission a judge failure.
// `rerun` gets their indexes. When it fails too, the first results stand.
export async function rerunJudgeFailures(
  results: Judge0Result[],
  rerun: (indexes: number[]) => Promise<Judge0Result[]>,
): Promise<Judge0Result[]> {
  const failed = results.flatMap((r, i) => (isJudgeFailure(statusVerdict(r)) ? [i] : []));
  if (failed.length === 0) return results;
  const again = await rerun(failed).catch(() => []);
  return results.map((r, i) => again[failed.indexOf(i)] ?? r);
}

export function verdictFor(result: Judge0Result, expectedOutput: string, memoryLimitKb?: number): CpVerdict {
  if (isRuntimeError(result.statusId)) {
    const hitMemoryLimit = memoryLimitKb !== undefined && result.memoryKb !== null && result.memoryKb >= memoryLimitKb;
    if (hitMemoryLimit || MEMORY_ERROR_PATTERN.test(result.stderr)) {
      return "memory_limit_exceeded";
    }
  }
  const verdict = statusVerdict(result);
  if (verdict !== "accepted") return verdict;
  return outputsMatch(result.stdout, expectedOutput) ? "accepted" : "wrong_answer";
}

// The verdict of a whole submission: the first test that did not pass. A test that Judge0 itself failed goes first: its
// result is unknown, so a score from the other tests would silently be too low.
export function overallVerdict(verdicts: CpVerdict[]): CpVerdict {
  return verdicts.find(isJudgeFailure) ?? verdicts.find((v) => v !== "accepted") ?? "accepted";
}
