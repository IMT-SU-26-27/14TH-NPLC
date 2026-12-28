"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { closeOpenFocusEvents, recordFocusLeave, recordFocusReturn } from "@/lib/actions/cp-focus";
import { setOutsideFullscreen } from "@/lib/cp/outside-fullscreen";
import type { CpFocusKind, FocusAwayState, FocusReturnResult } from "@/types/cp";

// Leaving for less than this is a flicker (a dialog of the browser itself, a focus bounce), not a decision.
const SETTLE_MS = 150;
// When the participant left for another page of the site, kept in the tab.
// shortcut: not tied to an account, so another team signing in to the same tab within a day would get it.
const LEFT_SITE_KEY = "cp-left-site-at";

function subscribeFullscreen(onChange: () => void) {
  document.addEventListener("fullscreenchange", onChange);
  return () => document.removeEventListener("fullscreenchange", onChange);
}

// Records every time the participant leaves the contest page while it is enabled (live contest pages only):
// the page hidden (another tab, minimised) or left for another page of the site, the browser losing focus (another app
// or window), and time spent outside fullscreen. The server ignores it unless the team's contest is live, and admins
// read it in Admin -> CP.
// onReturn runs once the server has recorded a return, with whether it became a warning; kind and ms are null for
// stretches closed by a reload (the page closed while away). returnedAt is when the participant came back, which can be
// well before the server answers.
export function useFocusMonitor(
  enabled: boolean,
  problemId: string | null,
  onReturn: (kind: CpFocusKind | null, ms: number | null, result: FocusReturnResult | null, returnedAt: number) => void,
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
        if (result.ok && result.data?.warned) onReturnRef.current(null, null, result.data, Date.now());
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
        .then((result) => onReturnRef.current(state.kind, ms, result?.ok ? result.data : null, returnedAt))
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

    // Without an event it is the page opening: not in fullscreen yet, instead of leaving it.
    const checkFullscreen = (event?: Event) => {
      if (document.fullscreenElement && outsideFullscreen) {
        finish(outsideFullscreen);
        outsideFullscreen = null;
        setOutsideFullscreen(null);
      } else if (!document.fullscreenElement && !outsideFullscreen) {
        outsideFullscreen = start("fullscreen_exit");
        setOutsideFullscreen({ since: outsideFullscreen.startedAt, exited: event !== undefined });
      }
    };

    const leftAt = Number(sessionStorage.getItem(LEFT_SITE_KEY));
    sessionStorage.removeItem(LEFT_SITE_KEY);
    // Older than a day is from an earlier round, in a tab that stayed open.
    if (Date.now() - leftAt < 86_400_000) finish({ ...start("tab_hidden"), startedAt: leftAt });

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
      setOutsideFullscreen(null);
      // Left through a link to another part of the site. A server action called from there never runs (Next.js answers
      // {}), so the time is kept in the tab and the next contest page reports it.
      if (!/\/cp(\/|$)/.test(window.location.pathname)) sessionStorage.setItem(LEFT_SITE_KEY, String(Date.now()));
    };
  }, [enabled]);

  return {
    fullscreen,
    enterFullscreen: () => document.documentElement.requestFullscreen().catch(() => undefined),
  };
}
