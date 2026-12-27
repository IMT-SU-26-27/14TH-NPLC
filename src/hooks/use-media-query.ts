"use client";

import { useSyncExternalStore } from "react";

// Whether a CSS media query matches. The server cannot know, so it renders with `onServer`.
export function useMediaQuery(query: string, onServer: boolean) {
  return useSyncExternalStore(
    (onChange) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", onChange);
      return () => list.removeEventListener("change", onChange);
    },
    () => window.matchMedia(query).matches,
    () => onServer,
  );
}
