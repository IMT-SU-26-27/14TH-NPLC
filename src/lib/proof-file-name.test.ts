import { test } from "node:test";
import assert from "node:assert/strict";
import { proofFileNames } from "./proof-file-name.ts";

const row = (id: string, team_name: string) => ({ id, team_name, payment_proof_public_id: "proof", payment_proof_format: "png" });

test("proofFileNames gives every team its own file", () => {
  const names = proofFileNames([row("1", "Alpha"), row("2", "Alpha (2)"), row("3", "alpha"), row("4", 'A/B\\C|"D"')]);
  assert.deepEqual([...names.values()], ["Alpha.png", "Alpha (2).png", "alpha (3).png", "ABCD.png"]);
});
