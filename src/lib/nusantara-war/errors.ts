import { databaseErrorMessage } from "@/lib/form";
import { formatMoney } from "@/lib/nusantara-war/format";
import type { FormState } from "@/types";

const MONEY_PARAMS = new Set(["need", "cash", "price", "amount"]);

// A failed Nusantara War call as an action result. Rules raise "nw:<code>" with the numbers for the message as JSON in
// the error detail; money in it is formatted here, so the dictionary only places it.
export function nwFailure(error: { code?: string; message: string; details?: string | null }) {
  const params: Record<string, string | number> = {};
  try {
    const detail: unknown = JSON.parse(error.details ?? "{}");
    if (detail && typeof detail === "object") {
      for (const [key, value] of Object.entries(detail)) {
        if (typeof value === "number") params[key] = MONEY_PARAMS.has(key) ? formatMoney(value) : value;
        else if (typeof value === "string") params[key] = value;
      }
    }
  } catch {
    // Not one of ours: the message alone is enough.
  }
  return { ok: false as const, message: databaseErrorMessage(error), params };
}

// The same, as form state.
export function nwFailureState(error: { code?: string; message: string; details?: string | null }): FormState {
  const { message, params } = nwFailure(error);
  return { status: "error", message, params };
}
