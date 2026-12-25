// True when the site answers. Next.js turns a refresh that gets no answer into a full page load, which leaves the
// browser's own error page on a screen nobody touches.
export async function serverIsUp(): Promise<boolean> {
  return fetch("/sw.js", { method: "HEAD", cache: "no-store" }).then(
    (response) => response.ok,
    () => false,
  );
}
