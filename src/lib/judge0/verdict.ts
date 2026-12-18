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

// Judge0 has no dedicated MLE status: cgroup OOM kills return runtime error (typically NZEC, exit 137)
// with memory >= limit, while single-shot huge allocations abort before reaching RSS limit with these errors.
const MEMORY_ERROR_PATTERN = /\b(?:std::bad_alloc|MemoryError|OutOfMemoryError)\b/;

function isRuntimeError(statusId: number): boolean {
  return statusId >= 7 && statusId <= 12;
}

export function verdictFor(result: Judge0Result, expectedOutput: string, memoryLimitKb?: number): CpVerdict {
  if (isRuntimeError(result.statusId)) {
    const hitMemoryLimit = memoryLimitKb !== undefined && result.memoryKb !== null && result.memoryKb >= memoryLimitKb;
    if (hitMemoryLimit || MEMORY_ERROR_PATTERN.test(result.stderr)) {
      return "memory_limit_exceeded";
    }
  }
  const verdict = STATUS_VERDICT[result.statusId] ?? "internal_error";
  if (verdict !== "accepted") return verdict;
  return outputsMatch(result.stdout, expectedOutput) ? "accepted" : "wrong_answer";
}
