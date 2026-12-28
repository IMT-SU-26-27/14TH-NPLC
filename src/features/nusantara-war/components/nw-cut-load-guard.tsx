"use client";

import { useEffect } from "react";
import { serverIsUp } from "@/lib/server-is-up";

// Renders nothing. Stands next to a page's <Suspense>, not inside it. When the connection breaks between the skeleton and
// the data, the browser goes on "loading" and React shows no error, so the skeleton would stay for good.
export function NwCutLoadGuard() {
  useEffect(() => {
    const id = setInterval(async () => {
      if (document.readyState !== "loading") clearInterval(id);
      else if (await serverIsUp()) location.reload();
    }, 60_000);
    return () => clearInterval(id);
  }, []);
  return null;
}
