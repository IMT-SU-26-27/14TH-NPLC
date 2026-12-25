import { databaseErrorMessage } from "@/lib/form";
import { formatMoney } from "@/lib/nusantara-war/format";
import type { FormState } from "@/types";

// Bad values the database refused: too large, not a valid value, missing, unknown id, outside a limit.
const INVALID_INPUT_CODES = new Set(["22003", "22P02", "23502", "23503", "23514"]);
const MONEY_PARAMS = new Set(["need", "cash", "price", "amount"]);

// The numbers of a message, with money already formatted, so the dictionary only places them.
export function nwParams(detail: unknown): Record<string, string | number> {
  const params: Record<string, string | number> = {};
  if (detail && typeof detail === "object") {
    for (const [key, value] of Object.entries(detail)) {
      if (typeof value === "number") params[key] = MONEY_PARAMS.has(key) ? formatMoney(value) : value;
      else if (typeof value === "string") params[key] = value;
    }
  }
  return params;
}

// A failed Nusantara War call as an action result. Rules raise "nw:<code>" with the numbers for the message as JSON in
// the error detail.
export function nwFailure(error: { code?: string; message: string; details?: string | null }) {
  let params: Record<string, string | number> = {};
  try {
    params = nwParams(JSON.parse(error.details ?? "{}"));
  } catch {
    // Not one of ours: the message alone is enough.
  }
  const message = INVALID_INPUT_CODES.has(error.code ?? "") ? "nw.errors.invalid_input" : databaseErrorMessage(error);
  return { ok: false as const, message, params };
}

// The same, as form state.
export function nwFailureState(error: { code?: string; message: string; details?: string | null }): FormState {
  const { message, params } = nwFailure(error);
  return { status: "error", message, params };
}
