// Asking the auth server who is signed in gets a second try when it answers 5xx or the connection drops: one failed
// read would otherwise look like "signed out". Database reads are already retried by supabase-js, and writes are never
// repeated because the first one may have gone through.
export async function retryFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  if (init?.method !== "GET" || !String(input).includes("/auth/v1/")) return fetch(input, init);
  const first = await fetch(input, init).catch(() => null);
  if (first && first.status < 500) return first;
  await new Promise((resolve) => setTimeout(resolve, 300));
  return fetch(input, init);
}
