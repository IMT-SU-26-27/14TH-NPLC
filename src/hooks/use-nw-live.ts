"use client";

import { useEffect, useRef } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { subscribeAuthed } from "@/lib/supabase/realtime";

// Calls onChange when one of these Nusantara War signals moves: "game" (the round), "monitor" (the big screens) or a
// team's registration id. `seen` is the sum of their versions when the page was rendered, so a change made before the
// connection was up, or while it was down, is noticed too.
export function useNwLive(ids: string[], seen: number, onChange: () => void) {
  const callback = useRef(onChange);
  const seenRef = useRef(seen);
  useEffect(() => {
    callback.current = onChange;
    seenRef.current = seen;
  });

  const list = ids.join(",");
  useEffect(
    () =>
      subscribeAuthed(
        `nw-live:${list}`,
        (channel) =>
          channel.on("postgres_changes", { event: "UPDATE", schema: "public", table: "nw_live", filter: `id=in.(${list})` }, () =>
            callback.current(),
          ),
        () => {
          void createSupabaseBrowserClient()
            .from("nw_live")
            .select("version")
            .in("id", list.split(","))
            .then(({ data }) => {
              if (data && data.reduce((sum, row) => sum + row.version, 0) > seenRef.current) callback.current();
            });
        },
      ),
    [list],
  );
}
