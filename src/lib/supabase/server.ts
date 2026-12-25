import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { publicEnv } from "@/lib/env";
import { authCookieOptions } from "@/lib/supabase/cookie-options";
import { retryFetch } from "@/lib/supabase/retry-fetch";
import type { Database } from "@/types/database";

export async function createSupabaseServerClient() {
  // Session reads are per request, and supabase-js reads the clock (Date.now) while checking the session,
  // which Cache Components rejects during prerendering. connection() defers everything after it to request time.
  await connection();
  const cookieStore = await cookies();

  return createServerClient<Database>(
    publicEnv.NEXT_PUBLIC_SUPABASE_URL,
    publicEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookieOptions: authCookieOptions,
      global: { fetch: retryFetch },
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            );
          } catch {
            // Called from a Server Component; src/proxy.ts refreshes the session instead.
          }
        },
      },
    },
  );
}
