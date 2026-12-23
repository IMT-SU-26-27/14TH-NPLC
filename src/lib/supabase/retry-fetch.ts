// Asking the auth server who is signed in gets a second try when it answers 5xx or the connection drops: one failed
// read would otherwise look like "signed out". Database reads are already retried by supabase-js, and writes are never
// repeated because the first one may have gone through.
export async function retryFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const read = init?.method === "GET";
  // A connection that goes silent would otherwise wait for minutes. Writes get longer: a problem can carry large tests.
  const send = () => fetch(input, { ...init, signal: init?.signal ?? AbortSignal.timeout(read ? 15_000 : 60_000) });
  if (!read || !String(input).includes("/auth/v1/")) return send();
  const first = await send().catch(() => null);
  if (first && first.status < 500) return first;
  await new Promise((resolve) => setTimeout(resolve, 300));
  return send();
}
