"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

function subscribe(onChange: () => void) {
  document.addEventListener("fullscreenchange", onChange);
  return () => document.removeEventListener("fullscreenchange", onChange);
}

// Whether to ask the participant to go fullscreen, and after leaving it the seconds left before that counts as a
// warning (graceSeconds, null when there is nothing to count down). Never asks where the browser has no fullscreen (iPhone).
export function useFullscreenReminder(graceSeconds: number) {
  // Assume fullscreen on the server so the notice never flashes before hydration.
  const needed = useSyncExternalStore(
    subscribe,
    () => document.fullscreenEnabled && document.fullscreenElement === null,
    () => false,
  );
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);

  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | undefined;
    const onChange = () => {
      clearInterval(timer);
      if (document.fullscreenElement) {
        setSecondsLeft(null);
        return;
      }
      const leftAt = Date.now();
      setSecondsLeft(graceSeconds);
      timer = setInterval(() => {
        const left = graceSeconds - Math.floor((Date.now() - leftAt) / 1000);
        setSecondsLeft(left > 0 ? left : null);
        if (left <= 0) clearInterval(timer);
      }, 1000);
    };
    const unsubscribe = subscribe(onChange);
    return () => {
      unsubscribe();
      clearInterval(timer);
    };
  }, [graceSeconds]);

  return { needed, secondsLeft, enter: () => void document.documentElement.requestFullscreen().catch(() => undefined) };
}
