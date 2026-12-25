import type { LeaderboardRow } from "@/types/cp";

// The rank of the last team that makes the final: `count` teams, not counting disqualified ones, as the finalist picker
// suggests them. Null when there are fewer teams, so no line is drawn.
export function finalistCutoff(rows: Pick<LeaderboardRow, "registration_id">[], disqualifiedIds: string[], count: number): number | null {
  const last = rows.filter((row) => !disqualifiedIds.includes(row.registration_id))[count - 1];
  return last ? rows.indexOf(last) + 1 : null;
}
