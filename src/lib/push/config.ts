import type { CurrentUser } from "@/types/auth";

// Web push for participants (dashboard prompt and the Profile switch). Off for the launch (not in design v86, untested end
// to end); turned on 1 Dec 2026 so teams hear about reviews and contest start/pause without a WhatsApp reminder.
// Browsers only allow push after the person taps "turn on" and grants permission, so it can never be on by default.
export const PARTICIPANT_PUSH_ENABLED = true;

export function pushEnabledFor(role: CurrentUser["role"]): boolean {
  return PARTICIPANT_PUSH_ENABLED || role === "admin";
}
