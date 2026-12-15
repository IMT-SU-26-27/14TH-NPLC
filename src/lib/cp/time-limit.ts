import type { CpLanguage } from "@/types/cp";
import type { Json } from "@/types/database";

// Display order and fallback multipliers when a problem has no explicit per-language limits yet.
export const LANGUAGE_TIME_FACTOR: Record<CpLanguage, number> = { cpp: 1, java: 2, python: 5 };
export const CP_LANGUAGE_ORDER: CpLanguage[] = ["cpp", "java", "python"];

type LimitMap = Partial<Record<CpLanguage, number>>;

function readLimit(map: Json | LimitMap | null | undefined, language: CpLanguage): number | null {
  if (!map || typeof map !== "object" || Array.isArray(map)) return null;
  const value = (map as Record<string, unknown>)[language];
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : null;
}

export function languageTimeLimitMs(
  problem: { time_limit_ms: number; time_limits_ms?: Json | LimitMap | null },
  language: CpLanguage,
): number {
  return readLimit(problem.time_limits_ms, language) ?? problem.time_limit_ms * LANGUAGE_TIME_FACTOR[language];
}

export function languageMemoryLimitKb(
  problem: { memory_limit_kb: number; memory_limits_kb?: Json | LimitMap | null },
  language: CpLanguage,
): number {
  return readLimit(problem.memory_limits_kb, language) ?? problem.memory_limit_kb;
}
