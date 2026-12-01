import type { CpLanguage } from "@/types/cp";

// Per-language time limit (Kenneth and Pak Rudi, 1 Dec 2026, HackerEarth's rule): a problem's time limit is the C++
// limit, Java gets 2x and Python 5x. Judge0 runs CPython, so Python needs the most room. In display order.
export const LANGUAGE_TIME_FACTOR: Record<CpLanguage, number> = { cpp: 1, java: 2, python: 5 };

export function languageTimeLimitMs(problemTimeLimitMs: number, language: CpLanguage): number {
  return problemTimeLimitMs * LANGUAGE_TIME_FACTOR[language];
}
