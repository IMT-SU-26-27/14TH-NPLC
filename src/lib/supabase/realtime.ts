import type { RealtimeChannel } from "@supabase/supabase-js";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

// Subscribes only after the signed-in user's token is on the realtime socket.
// Subscribing first (e.g. right after a full page load) joins as anon, and RLS then hides every row.
// onJoin runs when the channel is up: the first time, and after every lost connection. Changes made before that moment
// (since the page was rendered, or while offline) are never sent.
export function subscribeAuthed(
  name: string,
  build: (channel: RealtimeChannel) => RealtimeChannel,
  onJoin?: () => void,
): () => void {
  const supabase = createSupabaseBrowserClient();
  let channel: RealtimeChannel | null = null;
  let cancelled = false;

  (async () => {
    const { data } = await supabase.auth.getSession();
    await supabase.realtime.setAuth(data.session?.access_token ?? null);
    if (cancelled) return;
    channel = build(supabase.channel(name)).subscribe((status) => {
      if (status !== "SUBSCRIBED" || cancelled) return;
      onJoin?.();
    });
  })();

  return () => {
    cancelled = true;
    if (channel) supabase.removeChannel(channel);
  };
}
