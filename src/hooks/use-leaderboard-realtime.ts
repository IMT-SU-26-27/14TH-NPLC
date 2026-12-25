"use client";

import { useEffect, useState } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { subscribeAuthed } from "@/lib/supabase/realtime";
import type { LeaderboardRow } from "@/types/cp";

// Higher total, then more problems solved, then more tests passed (Event CP, 25 Dec 2026), then the guidebook's lower
// total runtime and lower total memory; still tied, the team that reached its score first (earlier last Accepted).
const solvedAt = (row: LeaderboardRow) => (row.last_solved_at ? new Date(row.last_solved_at).getTime() : Number.POSITIVE_INFINITY);

function rank(rows: LeaderboardRow[]): LeaderboardRow[] {
  return [...rows].sort(
    (a, b) =>
      Number(b.total_points) - Number(a.total_points) ||
      b.solved - a.solved ||
      b.tests_passed - a.tests_passed ||
      Number(a.total_runtime_ms) - Number(b.total_runtime_ms) ||
      Number(a.total_memory_kb) - Number(b.total_memory_kb) ||
      solvedAt(a) - solvedAt(b) ||
      a.team_name.localeCompare(b.team_name),
  );
}

// A row that came through Realtime while the server was still reading the list is newer than the one in the list.
function merge(list: LeaderboardRow[], shown: LeaderboardRow[]): LeaderboardRow[] {
  return rank(
    list.map((row) => {
      const current = shown.find((r) => r.registration_id === row.registration_id);
      return current?.updated_at && row.updated_at && new Date(current.updated_at) > new Date(row.updated_at) ? current : row;
    }),
  );
}

// Live leaderboard: applies inserts, updates and deletes on cp_scores as they happen. Each time the connection is up the
// rows are read again, because a score saved before that (while the page opened, or offline) never reaches this device.
// Disabled for participants while the leaderboard is frozen (they see no standings).
export function useLeaderboardRealtime(competitionId: string, initialRows: LeaderboardRow[], enabled = true) {
  const [rows, setRows] = useState(() => rank(initialRows));
  const [changedId, setChangedId] = useState<string | null>(null);
  const [previousInitial, setPreviousInitial] = useState(initialRows);

  // A refresh from the server (freeze, unfreeze or a restored connection) replaces the list.
  if (previousInitial !== initialRows) {
    setPreviousInitial(initialRows);
    setRows(merge(initialRows, rows));
  }

  useEffect(() => {
    if (!enabled) return;
    return subscribeAuthed(
      `cp-scores:${competitionId}`,
      (channel) =>
        channel
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "cp_scores", filter: `competition_id=eq.${competitionId}` },
          (payload) => {
            if (payload.eventType === "DELETE") return;
            const row = payload.new as LeaderboardRow;
            setRows((current) => rank([...current.filter((r) => r.registration_id !== row.registration_id), row]));
            setChangedId(row.registration_id);
          },
        )
        // Realtime cannot filter deletes on a column that is not in the primary key, so these arrive for every competition.
        .on("postgres_changes", { event: "DELETE", schema: "public", table: "cp_scores" }, (payload) => {
          const id = (payload.old as { registration_id: string }).registration_id;
          setRows((current) => current.filter((r) => r.registration_id !== id));
        }),
      () => {
        void createSupabaseBrowserClient()
          .from("cp_scores")
          .select("*")
          .eq("competition_id", competitionId)
          .then(({ data }) => {
            // Empty once the leaderboard is closed; the page then hides it.
            if (data?.length) setRows((current) => merge(data, current));
          });
      },
    );
  }, [competitionId, enabled]);

  return { rows, changedId };
}
