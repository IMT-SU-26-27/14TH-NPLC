// How a participant's output is matched against the expected output (Kenneth, 27 Nov 2026):
// - line by line, words split on single spaces, so spacing inside a line still counts;
// - trailing spaces, trailing blank lines and Windows line endings are ignored;
// - letter case is ignored (YES = yes);
// - where the expected word is a decimal number, any number within 10^-6 absolute or relative error is accepted.
// shortcut: one rule for every problem, add a per-problem judging mode if a problem needs exact case.

const TOLERANCE = 1e-6;
const NUMBER = /^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/;

export function normalizeOutput(text: string): string {
  return text
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.trimEnd())
    .join("\n")
    .replace(/\n+$/, "");
}

function wordsMatch(actual: string, expected: string): boolean {
  if (actual.toLowerCase() === expected.toLowerCase()) return true;
  // Integers stay exact: a double can't hold every 64-bit value.
  if (!NUMBER.test(expected) || !/[.eE]/.test(expected) || !NUMBER.test(actual)) return false;
  const a = Number(actual);
  const b = Number(expected);
  // The small factor absorbs the double error in the subtraction itself (0.333334 vs 0.333333).
  return Math.abs(a - b) <= TOLERANCE * Math.max(1, Math.abs(b)) * (1 + 1e-9);
}

export function outputsMatch(actual: string, expected: string): boolean {
  const actualLines = normalizeOutput(actual).split("\n");
  const expectedLines = normalizeOutput(expected).split("\n");
  if (actualLines.length !== expectedLines.length) return false;
  return expectedLines.every((line, i) => {
    const want = line.split(" ");
    const got = actualLines[i].split(" ");
    return got.length === want.length && want.every((word, j) => wordsMatch(got[j], word));
  });
}
