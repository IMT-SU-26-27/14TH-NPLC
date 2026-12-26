import assert from "node:assert/strict";
import { test } from "node:test";
import { databaseErrorMessage, fieldErrorState, isUnsettled } from "./form.ts";
import { signUpSchema } from "./validations/auth.ts";

test("field errors are always dictionary keys, never Zod's own English", () => {
  const long = signUpSchema.safeParse({ fullName: "a".repeat(101), email: "x", password: "p".repeat(80), confirmPassword: "p".repeat(80) });
  assert.ok(!long.success);
  const errors = fieldErrorState(long.error).fieldErrors!;
  assert.deepEqual(errors.fullName, [{ message: "validation.overLimit" }]);
  assert.deepEqual(errors.password, [{ message: "validation.overLimit" }]);
  assert.deepEqual(errors.email, [{ message: "validation.email" }]);
});

test("an unreachable database never shows its raw English error", () => {
  for (const error of [
    { message: "TypeError: fetch failed" },
    { code: "", message: "TypeError: fetch failed" },
    { code: "PGRST002", message: "Could not query the database for the schema cache. Retrying." },
  ])
    assert.equal(databaseErrorMessage(error), "errors.generic");
});

test("a signed-out press says so, and keeps the request key", () => {
  const message = databaseErrorMessage({ code: "42501", message: "permission denied for function nw_pos_save" });
  assert.equal(message, "errors.signInAgain");
  assert.ok(isUnsettled(message));
  assert.ok(isUnsettled("validation.fixFields"));
  assert.ok(!isUnsettled("nw.errors.team_not_in_slot"));
  assert.ok(!isUnsettled(undefined));
});

test("a war item sent again after a lost answer says that it already exists", () => {
  const error = { code: "23505", message: 'duplicate key value violates unique constraint "nw_items_name_key"' };
  assert.equal(databaseErrorMessage(error), "errors.duplicateNwItem");
});
