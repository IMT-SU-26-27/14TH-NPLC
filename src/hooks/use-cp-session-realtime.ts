"use client";

import { useEffect, useRef } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { subscribeAuthed } from "@/lib/supabase/realtime";
import type { CpSessionStatus } from "@/types/cp";

// Calls `onStatus` whenever the admin starts, ends or resets this competition's contest, and each time the
// connection is up when the session changed since the page was rendered (`updatedAt`): a pause or start made before that
// never reaches this device. One small read per connection: the callers decide by status, and refreshing the whole page
// on every device at once is heavier.
// Supabase hands back an existing channel of the same name, even one still being removed. A listener that swaps places
// with a page's own listener (the contest bar of the device screens) passes its own channelName.
export function useCpSessionRealtime(
  competitionId: string,
  updatedAt: string | undefined,
  onStatus: (status: CpSessionStatus) => void,
  channelName = "cp-session",
) {
  const latest = useRef({ updatedAt, onStatus });
  useEffect(() => {
    latest.current = { updatedAt, onStatus };
  });

  useEffect(() => {
    return subscribeAuthed(
      `${channelName}:${competitionId}`,
      (channel) =>
        channel.on(
          "postgres_changes",
          { event: "UPDATE", schema: "public", table: "cp_sessions", filter: `competition_id=eq.${competitionId}` },
          (payload) => latest.current.onStatus((payload.new as { status: CpSessionStatus }).status),
        ),
      () => {
        void createSupabaseBrowserClient()
          .from("cp_sessions")
          .select("status, updated_at")
          .eq("competition_id", competitionId)
          .maybeSingle()
          .then(({ data }) => {
            if (data && data.updated_at !== latest.current.updatedAt) latest.current.onStatus(data.status);
          });
      },
    );
  }, [competitionId, channelName]);
}
