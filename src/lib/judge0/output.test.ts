import { test } from "node:test";
import assert from "node:assert/strict";
import { outputsMatch } from "./output.ts";

// The judging rule (Kenneth, 27 Nov 2026). A change here changes contest verdicts, so every case is pinned.
test("outputsMatch follows the judging rule", () => {
  const cases: [actual: string, expected: string, match: boolean][] = [
    ["1 2 3", "1 2 3", true],
    ["1 2 3  \r\n\r\n", "1 2 3", true], // trailing spaces, Windows line ends and blank lines are ignored
    ["1  2 3", "1 2 3", false], // spacing inside a line counts
    ["YES", "yes", true], // letter case is ignored
    ["0.333334", "0.333333", true], // decimals: 1e-6 absolute error
    ["0.3333345", "0.333333", false],
    ["1000000.5", "1000000.0", true], // 1e-6 relative error on big decimals
    ["1000001", "1000000", false], // integers must match exactly
    ["1", "1.0", true],
    ["1.0", "1", false], // an integer answer stays exact
    ["1e400", "1e400", true],
    ["2", "1\n2", false], // line count must match
    ["", "", true],
  ];
  for (const [actual, expected, match] of cases) {
    assert.equal(outputsMatch(actual, expected), match, `${JSON.stringify(actual)} vs ${JSON.stringify(expected)}`);
  }
});
