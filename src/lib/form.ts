import { z } from "zod";
import type { FieldErrors, FormState } from "@/types";

// Server Actions return dictionary keys; client components translate them with useI18n().

export const initialFormState: FormState = { status: "idle" };

export function fieldErrorState(error: z.ZodError, message = "validation.fixFields"): FormState {
  const fieldErrors: FieldErrors = {};
  // Rules without a message of their own (mostly .max()) carry Zod's English sentence instead of a dictionary key.
  const messageFor = (issue: z.core.$ZodIssue) =>
    !issue.message.includes(" ") ? issue.message : issue.code === "too_big" ? "validation.overLimit" : "validation.invalidValue";
  for (const [field, messages] of Object.entries(z.flattenError(error, messageFor).fieldErrors)) {
    fieldErrors[field] = (messages as string[] | undefined)?.map((m) => ({ message: m }));
  }
  return { status: "error", message, fieldErrors };
}

export function errorState(message: string): FormState {
  return { status: "error", message };
}

export function successState(message: string): FormState {
  return { status: "success", message };
}

// A Supabase Auth error as a dictionary key. Auth's own texts are English, so none is shown as-is.
export function authErrorKey(error: { code?: string; status?: number }): string {
  if (error.code === "same_password") return "auth.errors.samePassword";
  if (error.code === "weak_password") return "auth.errors.weakPassword";
  return error.status === 429 ? "auth.errors.rateLimited" : "errors.generic";
}

// Messages raised by the schema's RAISE EXCEPTION statements, matched by prefix.
const RAISED: [string, string][] = [
  ["The economy game has not started", "rally.eco.notStarted"],
  ["The economy game has ended", "rally.eco.ended"],
  ["The economy game is not running", "rally.eco.notRunning"],
  ["Not enough money", "rally.eco.notEnoughMoney"],
  ["Out of stock", "rally.eco.outOfStock"],
  ["This item is not for sale", "rally.eco.notForSale"],
  ["This asset is not for sale", "rally.eco.notForSale"],
  ["This land already has an owner", "rally.eco.landOwned"],
  ["This land does not exist", "rally.eco.landMissing"],
  ["The team does not own this land", "rally.eco.notOwner"],
  ["The target team does not own this land", "rally.eco.notOwner"],
  ["The team does not have this item", "rally.eco.noItem"],
  ["Not enough shares", "rally.eco.notEnoughShares"],
  ["Not enough defense items", "rally.eco.notEnoughDefense"],
  ["Use an attack item", "rally.eco.useAttack"],
  ["Use a defense item", "rally.eco.useDefense"],
  ["A team cannot attack itself", "rally.eco.selfAttack"],
  ["Attacks are closed", "rally.eco.attacksClosed"],
  ["This event does not exist or is off", "rally.eco.eventMissing"],
  ["You are already on a team", "errors.alreadyOnTeam"],
  ["End the preliminary round before starting the final", "admin.cp.final.endFirst"],
  ["Choose the finalists before starting the final", "admin.cp.final.chooseFirst"],
  ["The finalists can only be changed after", "admin.cp.final.endFirst"],
  ["This problem was changed or deleted", "errors.changedElsewhere"],
  ["A test case to keep was not found", "errors.changedElsewhere"],
  ["The leader is already on this team", "errors.alreadyOnTeam"],
  ["Registration for this competition is closed", "errors.registrationClosed"],
  ["No team has this code", "errors.teamNotFound"],
  ["This team is no longer accepting members", "errors.teamNotAccepting"],
  ["This team already has the maximum", "errors.teamFull"],
  ["The team name cannot be changed", "errors.teamNameLocked"],
  ["This registration can no longer be edited", "errors.registrationLocked"],
  ["Only an admin can", "errors.adminOnly"],
  ["Admins only", "errors.adminOnly"],
  ["Upload the payment proof before submitting", "errors.proofRequired"],
  ["School is required", "validation.fixFields"],
  ["Add the twibbon post link before submitting", "errors.twibbonRequired"],
  ["LO accounts cannot join a team", "errors.loCannotJoin"],
  ["You are not assigned to this post", "rally.errors.notAssigned"],
  ["The Rally session is not open", "rally.errors.sessionNotOpen"],
  ["This post is not active", "rally.errors.postInactive"],
  ["No team matches this code", "rally.errors.teamNotFound"],
  ["This team is not in this competition", "rally.errors.wrongCompetition"],
  ["This team has not been accepted", "rally.errors.notAccepted"],
  ["This post does not allow a draw", "rally.errors.noDraw"],
  ["This team already has a result at this post", "rally.errors.duplicate"],
  ["Only the LO who recorded a result can undo it", "rally.errors.notOwner"],
  ["This result was already cancelled", "rally.errors.alreadyCancelled"],
  ["The undo window has passed", "rally.errors.undoExpired"],
  ["A reason is required", "rally.errors.reasonRequired"],
  ["The new result is the same as the old one", "rally.errors.sameOutcome"],
  ["Only LO accounts can be assigned to a post", "errors.invalidRequest"],
  ["This competition needs", "errors.teamSize"],
  ["The team quota for this competition is full", "errors.quotaFull"],
  ["A team needs exactly one leader", "errors.teamSize"],
  ["The team leader cannot be removed", "errors.leaderProtected"],
  ["Sign in to", "errors.signInAgain"],
  ["This team has been disqualified", "errors.disqualified"],
  ["Only an admin can disqualify a team", "errors.adminOnly"],
];

// A database error as form state. A message that belongs to one field (a NISN already used, ...) is shown on that
// field, with the usual "fix the marked fields" alert under the form.
export function databaseErrorState(error: { code?: string; message: string }, fieldFor: Record<string, string> = {}): FormState {
  const message = databaseErrorMessage(error);
  const field = fieldFor[message];
  return field ? { status: "error", message: "validation.fixFields", fieldErrors: { [field]: [{ message }] } } : errorState(message);
}

// Maps Postgres errors (RAISE EXCEPTION, constraints) to a dictionary key.
// Unknown messages pass through unchanged and are shown as-is.
export function databaseErrorMessage(error: { code?: string; message: string }): string {
  const raised = RAISED.find(([prefix]) => error.message.startsWith(prefix));
  if (raised) return raised[1];
  if (error.code === "23505") {
    if (error.message.includes("nisn")) return "errors.duplicateNisn";
    if (error.message.includes("email")) return "errors.duplicateEmail";
    if (error.message.includes("team_name")) return "errors.duplicateTeamName";
    if (error.message.includes("round_level")) return "errors.duplicateLevel";
    if (error.message.includes("slug")) return "errors.duplicateSlug";
    if (error.message.includes("rally_posts_competition_name")) return "errors.duplicateRallyPost";
    if (error.message.includes("members_user") || error.message.includes("competition_leader")) return "errors.alreadyOnTeam";
  }
  if (error.code === "42501") return "errors.permission";
  // A value a check constraint refused and no form rule caught.
  if (error.code === "23514") return "errors.invalidRequest";
  // What this row belongs to was deleted in the meantime.
  if (error.code === "23503") return "errors.invalidRequest";
  // Text with a NUL character, mostly from a file that is not UTF-8.
  if (error.code === "22P05") return "errors.invalidCharacters";
  // No code or PGRST0..: the database was not reached ("TypeError: fetch failed", no free connection). 40P01, a deadlock:
  // Postgres undid this change so that another one could finish. Trying again works for all of them.
  if (!error.code || error.code.startsWith("PGRST0") || error.code === "40P01") return "errors.generic";
  return error.message;
}
