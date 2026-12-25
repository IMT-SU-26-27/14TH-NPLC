import assert from "node:assert/strict";
import { test } from "node:test";
import { tryTwice } from "./try-twice.ts";

function answers(...errors: (string | null)[]) {
  let sent = 0;
  return { send: async () => ({ error: errors[sent++] }), sent: () => sent };
}

test("sends again only after an error, and never a third time", async () => {
  const ok = answers(null, "unused");
  assert.equal((await tryTwice(ok.send)).error, null);
  assert.equal(ok.sent(), 1);

  const recovered = answers("dropped", null);
  assert.equal((await tryTwice(recovered.send)).error, null);
  assert.equal(recovered.sent(), 2);

  const failed = answers("first", "second", null);
  assert.equal((await tryTwice(failed.send)).error, "second");
  assert.equal(failed.sent(), 2);
});
