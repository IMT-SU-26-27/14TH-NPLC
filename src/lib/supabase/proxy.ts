import { createServerClient } from "@supabase/ssr";
import { isAuthRetryableFetchError } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { publicEnv } from "@/lib/env";
import { authCookieOptions } from "@/lib/supabase/cookie-options";
import { retryFetch } from "@/lib/supabase/retry-fetch";
import type { Database } from "@/types/database";

// Refreshes the auth session cookie on every request and returns a client bound to it.
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient<Database>(
    publicEnv.NEXT_PUBLIC_SUPABASE_URL,
    publicEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookieOptions: authCookieOptions,
      global: { fetch: retryFetch },
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
          Object.entries(headers).forEach(([key, value]) => response.headers.set(key, value));
        },
      },
    },
  );

  // Do not run code between createServerClient and getUser: it must refresh the session first.
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  // authDown: the auth server did not answer, so nobody knows whether this visitor is signed in.
  return { supabase, user, authDown: isAuthRetryableFetchError(error), response: () => response };
}

// Redirects while keeping any refreshed auth cookies.
export function redirectWithCookies(url: URL, from: NextResponse, status: 303 | 307): NextResponse {
  const redirect = NextResponse.redirect(url, status);
  from.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
  // Responses that set auth cookies must not be cached (see @supabase/ssr SetAllCookies).
  for (const key of ["cache-control", "expires", "pragma"]) {
    const value = from.headers.get(key);
    if (value) redirect.headers.set(key, value);
  }
  return redirect;
}
