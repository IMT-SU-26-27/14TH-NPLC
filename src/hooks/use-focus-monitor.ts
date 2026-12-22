"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { closeOpenFocusEvents, recordFocusLeave, recordFocusReturn } from "@/lib/actions/cp-focus";
import type { CpFocusKind, FocusAwayState, FocusReturnResult } from "@/types/cp";

// Leaving for less than this is a flicker (a dialog of the browser itself, a focus bounce), not a decision.
const SETTLE_MS = 150;

function subscribeFullscreen(onChange: () => void) {
  document.addEventListener("fullscreenchange", onChange);
  return () => document.removeEventListener("fullscreenchange", onChange);
}

// Records every time the participant leaves the contest page while it is enabled (live contest pages only):
// the page hidden (another tab, minimised) or left for another page of the site, the browser losing focus (another app
// or window), and time spent outside fullscreen. The server ignores it unless the team's contest is live, and admins
// read it in Admin -> CP.
// onReturn runs once the server has recorded a return, with whether it became a warning; kind and ms are null for
// stretches closed by a reload (the page closed while away).
export function useFocusMonitor(
  enabled: boolean,
  problemId: string | null,
  onReturn: (kind: CpFocusKind | null, ms: number | null, result: FocusReturnResult | null) => void,
) {
  // Assume fullscreen on the server so the banner never flashes before hydration.
  const fullscreen = useSyncExternalStore(
    subscribeFullscreen,
    () => document.fullscreenElement !== null,
    () => true,
  );

  const problemRef = useRef(problemId);
  const onReturnRef = useRef(onReturn);
  useEffect(() => {
    problemRef.current = problemId;
    onReturnRef.current = onReturn;
  });

  useEffect(() => {
    if (!enabled) return;

    // Close anything left open by an earlier load first, so it cannot close the rows this load opens.
    const ready = closeOpenFocusEvents()
      .then((result) => {
        if (result.ok && result.data?.warned) onReturnRef.current(null, null, result.data);
      })
      .catch(() => undefined);
    let away: FocusAwayState | null = null;
    let outsideFullscreen: FocusAwayState | null = null;
    let settle: ReturnType<typeof setTimeout> | undefined;

    const start = (kind: CpFocusKind): FocusAwayState => ({
      kind,
      startedAt: Date.now(),
      id: ready
        .then(() => recordFocusLeave({ kind, problemId: problemRef.current }))
        .then((result) => (result.ok && result.data ? result.data.id : null))
        .catch(() => null),
    });

    // Next.js sends server actions one at a time, so during a Run or Submit both calls wait until it is judged. The
    // length of the stretch is therefore measured here, not from when the calls arrive.
    const finish = (state: FocusAwayState) => {
      const returnedAt = Date.now();
      const ms = Math.max(0, returnedAt - state.startedAt);
      void state.id
        .then((id) => (id ? recordFocusReturn({ id, awayMs: ms, sinceReturnMs: Math.max(0, Date.now() - returnedAt) }) : null))
        .then((result) => onReturnRef.current(state.kind, ms, result?.ok ? result.data : null))
        .catch(() => undefined);
    };

    const check = () => {
      const isAway = document.hidden || !document.hasFocus();
      if (isAway && !away) {
        clearTimeout(settle);
        settle = setTimeout(() => {
          if (!away && (document.hidden || !document.hasFocus())) away = start(document.hidden ? "tab_hidden" : "window_blur");
        }, SETTLE_MS);
      } else if (!isAway && away) {
        const left = away;
        away = null;
        finish(left);
      } else if (!isAway) {
        clearTimeout(settle);
      }
    };

    const checkFullscreen = () => {
      if (document.fullscreenElement && outsideFullscreen) {
        finish(outsideFullscreen);
        outsideFullscreen = null;
      } else if (!document.fullscreenElement && !outsideFullscreen) {
        outsideFullscreen = start("fullscreen_exit");
      }
    };

    checkFullscreen();
    check();
    document.addEventListener("visibilitychange", check);
    window.addEventListener("blur", check);
    window.addEventListener("focus", check);
    document.addEventListener("fullscreenchange", checkFullscreen);

    return () => {
      clearTimeout(settle);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("blur", check);
      window.removeEventListener("focus", check);
      document.removeEventListener("fullscreenchange", checkFullscreen);
      if (away) finish(away);
      if (outsideFullscreen) finish(outsideFullscreen);
      // Left through a link to another part of the site: away until the next contest page closes it.
      if (!/\/cp(\/|$)/.test(window.location.pathname)) start("tab_hidden");
    };
  }, [enabled]);

  return {
    fullscreen,
    enterFullscreen: () => document.documentElement.requestFullscreen().catch(() => undefined),
  };
}
