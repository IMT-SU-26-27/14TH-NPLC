import assert from "node:assert/strict";
import { test } from "node:test";
import { stillOwned } from "./quantities.ts";

test("an item used up at another booth no longer blocks the deal", () => {
  const items = [
    { id: 1, qty: 2 },
    { id: 2, qty: 5 },
  ];
  assert.deepEqual(stillOwned(items, { 1: 3, 2: 1, 9: 4 }), { 1: 2, 2: 1 });
  assert.deepEqual(stillOwned([], { 1: 3 }), {});
});
