"use client";

import { useLayoutEffect } from "react";
import { usePanelRef, type Layout, type LayoutChangedMeta } from "react-resizable-panels";
import { useMediaQuery } from "@/hooks/use-media-query";

const WIDTH_KEY = "nplc:cp:problem-width";

function readWidth(): number | null {
  try {
    const width = Number(window.localStorage.getItem(WIDTH_KEY));
    return Number.isFinite(width) && width > 0 ? width : null;
  } catch {
    return null;
  }
}

function saveWidth(width: number | null) {
  try {
    if (width === null) window.localStorage.removeItem(WIDTH_KEY);
    else window.localStorage.setItem(WIDTH_KEY, String(width));
  } catch {
    // Storage can be unavailable (private mode); the width is a convenience only.
  }
}

// Width of the statement beside the editor, in pixels: the one the participant dragged it to (kept in this browser), or
// the design's own width for the screen. reset() goes back to the design's width.
export function useProblemPanelWidth(active: boolean) {
  const panelRef = usePanelRef();
  const wide = useMediaQuery("(min-width: 1440px)", true);
  const medium = useMediaQuery("(min-width: 1280px)", true);
  const defaultWidth = wide ? 560 : medium ? 500 : 400;

  useLayoutEffect(() => {
    if (active) panelRef.current?.resize(readWidth() ?? defaultWidth);
  }, [active, defaultWidth, panelRef]);

  function onLayoutChanged(_layout: Layout, meta: LayoutChangedMeta) {
    if (meta.isUserInteraction && panelRef.current) saveWidth(Math.round(panelRef.current.getSize().inPixels));
  }

  function reset() {
    saveWidth(null);
    panelRef.current?.resize(defaultWidth);
  }

  return { panelRef, defaultWidth, onLayoutChanged, reset };
}
