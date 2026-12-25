// Sends a database request once more, a second later, when it failed: supabase-js returns a dropped connection as `error`.
// Only for requests that are safe to send twice.
export async function tryTwice<T extends { error: unknown }>(send: () => PromiseLike<T>): Promise<T> {
  const first = await send();
  if (!first.error) return first;
  await new Promise((resolve) => setTimeout(resolve, 1000));
  return send();
}
