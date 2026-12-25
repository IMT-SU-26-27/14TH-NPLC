import assert from "node:assert/strict";
import { test } from "node:test";
import { finalistCutoff } from "./finalist-cutoff.ts";

const rows = ["a", "b", "c", "d"].map((registration_id) => ({ registration_id }));

test("the cut-off moves down one rank for each disqualified team above it", () => {
  assert.equal(finalistCutoff(rows, [], 2), 2);
  assert.equal(finalistCutoff(rows, ["a"], 2), 3);
  assert.equal(finalistCutoff(rows, ["d"], 2), 2);
  assert.equal(finalistCutoff(rows, ["a", "b", "c"], 2), null);
  assert.equal(finalistCutoff([], [], 2), null);
});
