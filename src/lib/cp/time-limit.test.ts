import { test } from "node:test";
import assert from "node:assert/strict";
import { CP_MAX_TIME_LIMIT_MS, languageTimeLimitMs } from "./time-limit.ts";

test("languageTimeLimitMs never goes past what ten tests can take before the judging deadline", () => {
  // No per-language limits: Java 2x and Python 5x the C++ limit, capped.
  assert.equal(languageTimeLimitMs({ time_limit_ms: 1000 }, "java"), 2000);
  assert.equal(languageTimeLimitMs({ time_limit_ms: 1000 }, "python"), 5000);
  assert.equal(languageTimeLimitMs({ time_limit_ms: 4000 }, "python"), CP_MAX_TIME_LIMIT_MS);
  // Set by hand: used as is, capped for problems saved before the cap.
  const manual = { time_limit_ms: 1000, time_limits_ms: { cpp: 1000, java: 3000, python: 15000 } };
  assert.equal(languageTimeLimitMs(manual, "java"), 3000);
  assert.equal(languageTimeLimitMs(manual, "python"), CP_MAX_TIME_LIMIT_MS);
});
