"use client";

import { useEffect, useState } from "react";
import { rankRallyScores } from "@/lib/rally/ranking";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { subscribeAuthed } from "@/lib/supabase/realtime";
import type { RallyScore } from "@/types/rally";

// A row that came through Realtime while the server was still reading the list is newer than the one in the list.
function merge(list: RallyScore[], shown: RallyScore[]): RallyScore[] {
  return rankRallyScores(
    list.map((row) => {
      const current = shown.find((r) => r.registration_id === row.registration_id);
      return current && new Date(current.updated_at) > new Date(row.updated_at) ? current : row;
    }),
  );
}

// Live leaderboard: applies changes to rally_scores as they happen. Each time the connection is up the rows are read
// again, because a score saved before that (while the page opened, or offline) never reaches this device.
// Off for participants while frozen, because they see no standings.
export function useRallyLeaderboardRealtime(competitionId: string, initialRows: RallyScore[], enabled: boolean) {
  const [rows, setRows] = useState(() => rankRallyScores(initialRows));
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
      `rally-scores:${competitionId}`,
      (channel) =>
        channel
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "rally_scores", filter: `competition_id=eq.${competitionId}` },
            (payload) => {
              if (payload.eventType === "DELETE") return;
              const row = payload.new as RallyScore;
              setRows((current) => rankRallyScores([...current.filter((r) => r.registration_id !== row.registration_id), row]));
              setChangedId(row.registration_id);
            },
          )
          // Realtime cannot filter deletes on a column that is not in the primary key, so these arrive for every competition.
          .on("postgres_changes", { event: "DELETE", schema: "public", table: "rally_scores" }, (payload) => {
            const id = (payload.old as { registration_id: string }).registration_id;
            setRows((current) => current.filter((r) => r.registration_id !== id));
          }),
      () => {
        void createSupabaseBrowserClient()
          .from("rally_scores")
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
