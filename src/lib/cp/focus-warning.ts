import type { FocusWarning } from "@/types/cp";

// The focus monitor sits above the contest pages; the problem page listens for this event to show a new warning in its
// own banner instead of a toast.
export const FOCUS_WARNING_EVENT = "nplc:focus-warning";

export function announceFocusWarning(warning: FocusWarning) {
  window.dispatchEvent(new CustomEvent<FocusWarning>(FOCUS_WARNING_EVENT, { detail: warning }));
}
