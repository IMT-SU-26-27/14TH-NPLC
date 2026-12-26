// True when the site answers. Next.js turns a refresh that gets no answer into a full page load, which leaves the
// browser's own error page on a screen nobody touches. The time limit: a connection that went silent would otherwise be waited for without end. Not
// shorter: a busy server answers this in seconds too, and then no page would refresh any more.
export async function serverIsUp(): Promise<boolean> {
  return fetch("/sw.js", { method: "HEAD", cache: "no-store", signal: AbortSignal.timeout(10_000) }).then(
    (response) => response.ok,
    () => false,
  );
}
