import assert from "node:assert/strict";
import { test } from "node:test";
import { searchPattern } from "./search-pattern.ts";

test("names with filter characters keep their length, so they still match", () => {
  assert.equal(searchPattern("Tim (Alpha)"), "%Tim _Alpha_%");
  assert.equal(searchPattern("SMA 1, Surabaya"), "%SMA 1_ Surabaya%");
  assert.equal(searchPattern("100%*\\"), "%100___%");
});
