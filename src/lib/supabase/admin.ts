import "server-only";
import { createClient } from "@supabase/supabase-js";
import { getServerEnv } from "@/lib/server-env";
import type { Database } from "@/types/database";

// Service role client: bypasses RLS. Only for server-side work no user may do directly,
// such as reading hidden test cases and recording judged submissions.
export function createSupabaseAdminClient() {
  const env = getServerEnv();
  return createClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
    // A connection that goes silent would otherwise wait for minutes. While a judge queue check hangs, its row stays first
    // and no other team can start, so this stays below the 30 s after which the queue drops a silent row.
    global: { fetch: (input, init) => fetch(input, { ...init, signal: init?.signal ?? AbortSignal.timeout(15_000) }) },
  });
}
