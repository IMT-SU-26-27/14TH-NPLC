import type { CpLanguage, CpLanguageLimits } from "@/types/cp";
import type { Json } from "@/types/database";

// Display order and fallback multipliers when a problem has no explicit per-language limits yet.
export const LANGUAGE_TIME_FACTOR: Record<CpLanguage, number> = { cpp: 1, java: 2, python: 5 };
// The most a test may take. Ten tests (CP_MAX_TEST_CASES) run one after another on a Judge0 worker; at 8 s each, plus
// Judge0's extra second and a Java compile, they still end inside JUDGING_TIMEOUT_MS, so a slow program gets its TLE.
export const CP_MAX_TIME_LIMIT_MS = 8000;
export const CP_LANGUAGE_ORDER: CpLanguage[] = ["cpp", "java", "python"];

function readLimit(map: Json | CpLanguageLimits | null | undefined, language: CpLanguage): number | null {
  if (!map || typeof map !== "object" || Array.isArray(map)) return null;
  const value = (map as Record<string, unknown>)[language];
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : null;
}

export function languageTimeLimitMs(
  problem: { time_limit_ms: number; time_limits_ms?: Json | CpLanguageLimits | null },
  language: CpLanguage,
): number {
  const limit = readLimit(problem.time_limits_ms, language) ?? problem.time_limit_ms * LANGUAGE_TIME_FACTOR[language];
  return Math.min(CP_MAX_TIME_LIMIT_MS, limit);
}

export function languageMemoryLimitKb(
  problem: { memory_limit_kb: number; memory_limits_kb?: Json | CpLanguageLimits | null },
  language: CpLanguage,
): number {
  return readLimit(problem.memory_limits_kb, language) ?? problem.memory_limit_kb;
}
