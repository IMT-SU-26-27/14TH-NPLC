import type { RealtimeChannel } from "@supabase/supabase-js";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

// Subscribes only after the signed-in user's token is on the realtime socket.
// Subscribing first (e.g. right after a full page load) joins as anon, and RLS then hides every row.
// onRejoin runs when the channel is back after a lost connection: changes made in between are never sent again.
export function subscribeAuthed(
  name: string,
  build: (channel: RealtimeChannel) => RealtimeChannel,
  onRejoin?: () => void,
): () => void {
  const supabase = createSupabaseBrowserClient();
  let channel: RealtimeChannel | null = null;
  let cancelled = false;
  let joined = false;

  (async () => {
    const { data } = await supabase.auth.getSession();
    await supabase.realtime.setAuth(data.session?.access_token ?? null);
    if (cancelled) return;
    channel = build(supabase.channel(name)).subscribe((status) => {
      if (status !== "SUBSCRIBED" || cancelled) return;
      if (joined) onRejoin?.();
      joined = true;
    });
  })();

  return () => {
    cancelled = true;
    if (channel) supabase.removeChannel(channel);
  };
}
