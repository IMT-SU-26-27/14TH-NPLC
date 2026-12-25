import { test } from "node:test";
import assert from "node:assert/strict";
import { formatConstraintsForDisplay } from "./format-constraints.ts";

test("formatConstraintsForDisplay converts plain, unicode, and backticked CP constraints to KaTeX LaTeX", () => {
  const cases: [input: string, expected: string][] = [
    ["1 <= n <= 10^5", "$1 \\le n \\le 10^{5}$"],
    ["- 1 <= n <= 10^5", "- $1 \\le n \\le 10^{5}$"],
    ["-10^9 <= a_i <= 10^9", "$-10^{9} \\le a_i \\le 10^{9}$"],
    ["-10^9 ≤ a, b ≤ 10^9", "$-10^{9} \\le a, b \\le 10^{9}$"],
    ["`-10^9 ≤ a, b ≤ 10^9`", "$-10^{9} \\le a, b \\le 10^{9}$"],
    ["`1 <= n <= 10^5`", "$1 \\le n \\le 10^{5}$"],
    ["1 <= N, M <= 2 * 10^5", "$1 \\le N, M \\le 2 \\times 10^{5}$"],
    ["1 ≤ N ≤ 2 × 10^5", "$1 \\le N \\le 2 \\times 10^{5}$"],
    ["1 <= |S| <= 10^5", "$1 \\le |S| \\le 10^{5}$"],
    ["a != b", "$a \\ne b$"],
    ["n >= 1", "$n \\ge 1$"],
    ["Jumlah semua N <= 2 * 10^5", "Jumlah semua $N \\le 2 \\times 10^{5}$"],
    ["Maksimal 10^18 operasi.", "Maksimal $10^{18}$ operasi."],
  ];

  for (const [input, expected] of cases) {
    assert.equal(formatConstraintsForDisplay(input), expected, input);
  }
});

test("formatConstraintsForDisplay leaves existing LaTeX, non-math code spans, and plain prose untouched", () => {
  const cases: [input: string, expected: string][] = [
    ["- $1 \\leqslant n \\leqslant 10^5$", "- $1 \\leqslant n \\leqslant 10^5$"],
    ["Jangan gunakan `sort()` pada solusi.", "Jangan gunakan `sort()` pada solusi."],
    ["Semua karakter adalah huruf kecil.", "Semua karakter adalah huruf kecil."],
    ["```\n1 <= n <= 10^5\n```", "```\n1 <= n <= 10^5\n```"],
  ];

  for (const [input, expected] of cases) {
    assert.equal(formatConstraintsForDisplay(input), expected, input);
  }
});
