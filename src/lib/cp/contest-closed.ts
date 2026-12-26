import type { ContestClosed } from "@/types/cp";

// Why Run and Submit are closed on the open problem page, known in this browser before the server renders the page again:
// the clock reached the end, the server ended the contest, or a request came back because the team is disqualified.
let closed: ContestClosed | null = null;
const listeners = new Set<() => void>();

export function getContestClosed(): ContestClosed | null {
  return closed;
}

export function setContestClosed(value: ContestClosed | null) {
  // The clock knows less than the server does.
  if (closed === value || (value === "timeUp" && closed !== null)) return;
  closed = value;
  listeners.forEach((listener) => listener());
}

export function subscribeContestClosed(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
