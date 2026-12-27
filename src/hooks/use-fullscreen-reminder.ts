"use client";

import { useSyncExternalStore } from "react";
import { getOutsideFullscreen, subscribeOutsideFullscreen } from "@/lib/cp/outside-fullscreen";
import { CP_FULLSCREEN_GRACE_SECONDS } from "@/lib/validations/cp";
import { useCountdown } from "@/hooks/use-countdown";

function subscribe(onChange: () => void) {
  document.addEventListener("fullscreenchange", onChange);
  return () => document.removeEventListener("fullscreenchange", onChange);
}

// Whether to ask the participant to go fullscreen, and the seconds left before being outside it counts as a warning
// (null when nothing is counting any more). That time also runs before the first time in fullscreen: exited tells the
// two apart. Never asks where the browser has no fullscreen (iPhone).
export function useFullscreenReminder() {
  // Assume fullscreen on the server so the notice never flashes before hydration.
  const needed = useSyncExternalStore(
    subscribe,
    () => document.fullscreenEnabled && document.fullscreenElement === null,
    () => false,
  );
  const outside = useSyncExternalStore(subscribeOutsideFullscreen, getOutsideFullscreen, () => null);
  const left = useCountdown(outside && new Date(outside.since + CP_FULLSCREEN_GRACE_SECONDS * 1000).toISOString());

  return {
    needed,
    secondsLeft: left || null,
    exited: outside?.exited ?? false,
    enter: () => void document.documentElement.requestFullscreen().catch(() => undefined),
  };
}
