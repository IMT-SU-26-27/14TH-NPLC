"use client";

import { useEffect, useState } from "react";

// Whole seconds since a moment on this browser's clock, updated every second.
export function useElapsedSeconds(since: number) {
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setSeconds(Math.max(0, Math.floor((Date.now() - since) / 1000))), 1000);
    return () => clearInterval(id);
  }, [since]);

  return seconds;
}
