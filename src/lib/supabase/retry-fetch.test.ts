import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { retryFetch } from "./retry-fetch.ts";

const USER = "http://x/auth/v1/user";
const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

// Answers with these statuses in order ("drop" = the connection fails) and counts the calls.
function answers(...list: (number | "drop")[]) {
  const seen = { calls: 0 };
  globalThis.fetch = async () => {
    const next = list[seen.calls++];
    if (next === "drop") throw new TypeError("fetch failed");
    return new Response(null, { status: next });
  };
  return seen;
}

test("a read is tried again once after a 5xx or a dropped connection", async () => {
  for (const failure of [500, 503, "drop"] as const) {
    const seen = answers(failure, 200);
    assert.equal((await retryFetch(USER, { method: "GET" })).status, 200);
    assert.equal(seen.calls, 2);
  }
  const down = answers(503, 503, 200);
  assert.equal((await retryFetch(USER, { method: "GET" })).status, 503);
  assert.equal(down.calls, 2);
});

test("a write, a table read and a normal answer are not repeated", async () => {
  const write = answers(500, 200);
  assert.equal((await retryFetch(USER, { method: "POST" })).status, 500);
  assert.equal(write.calls, 1);
  const table = answers(500, 200);
  assert.equal((await retryFetch("http://x/rest/v1/teams", { method: "GET" })).status, 500);
  assert.equal(table.calls, 1);
  const denied = answers(401, 200);
  assert.equal((await retryFetch(USER, { method: "GET" })).status, 401);
  assert.equal(denied.calls, 1);
});
