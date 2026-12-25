"use client";

import { useEffect, useState } from "react";

const PAGE_MS = 15_000;

// The page (from 1) a screen nobody controls shows now: the next one every 15 seconds, then the first again.
export function useRotatingPage(pageCount: number): number {
  const [turn, setTurn] = useState(0);

  useEffect(() => {
    if (pageCount < 2) return;
    const id = setInterval(() => setTurn((current) => current + 1), PAGE_MS);
    return () => clearInterval(id);
  }, [pageCount]);

  return (turn % Math.max(1, pageCount)) + 1;
}
