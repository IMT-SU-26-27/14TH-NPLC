"use client";

import { useEffect, useRef } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { subscribeAuthed } from "@/lib/supabase/realtime";
import type { Tables } from "@/types/database";

// Calls `onChange` whenever an admin opens or closes the session, or freezes the leaderboard, and with the current
// session each time the connection is up, because a change made before that never reaches this device.
export function useRallySessionRealtime(competitionId: string, onChange: (session: Tables<"rally_sessions">) => void) {
  const callback = useRef(onChange);
  useEffect(() => {
    callback.current = onChange;
  });

  useEffect(() => {
    let heardAt = 0;
    return subscribeAuthed(
      `rally-session:${competitionId}`,
      (channel) =>
        channel.on(
          "postgres_changes",
          { event: "*", schema: "public", table: "rally_sessions", filter: `competition_id=eq.${competitionId}` },
          (payload) => {
            if (payload.eventType === "DELETE") return;
            const session = payload.new as Tables<"rally_sessions">;
            heardAt = Date.parse(session.updated_at);
            callback.current(session);
          },
        ),
      () => {
        void createSupabaseBrowserClient()
          .from("rally_sessions")
          .select("*")
          .eq("competition_id", competitionId)
          .maybeSingle()
          .then(({ data }) => {
            // A change that arrived while this was being read is newer than what was read.
            if (data && Date.parse(data.updated_at) >= heardAt) callback.current(data);
          });
      },
    );
  }, [competitionId]);
}
