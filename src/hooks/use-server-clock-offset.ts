"use client";

import { useEffect, useState } from "react";
import { serverClockOffset } from "@/lib/cp/server-clock";

// Milliseconds the server clock is ahead of this device; `estimate` until measured.
export function useServerClockOffset(estimate = 0): number {
  const [offset, setOffset] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    void serverClockOffset().then((value) => {
      if (active) setOffset(value);
    });
    return () => {
      active = false;
    };
  }, []);

  return offset ?? estimate;
}
