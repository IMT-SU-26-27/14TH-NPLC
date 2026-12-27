"use client";

import { useLayoutEffect } from "react";
import { usePanelRef, type Layout, type LayoutChangedMeta } from "react-resizable-panels";

function readSize(key: string): string | null {
  try {
    const size = window.localStorage.getItem(key);
    return size && /^[1-9][\d.]*(px|%)$/.test(size) ? size : null;
  } catch {
    return null;
  }
}

function saveSize(key: string, size: string | null) {
  try {
    if (size === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, size);
  } catch {
    // Storage can be unavailable (private mode); the size is a convenience only.
  }
}

// Size of a panel the participant can drag, kept in this browser, or its default ("560px", "65%"). It is kept in the
// unit of the default. reset() goes back to the default.
export function usePanelSize(key: string, defaultSize: `${number}px` | `${number}%`, active: boolean) {
  const panelRef = usePanelRef();

  useLayoutEffect(() => {
    if (active) panelRef.current?.resize(readSize(key) ?? defaultSize);
  }, [active, defaultSize, key, panelRef]);

  function onLayoutChanged(_layout: Layout, meta: LayoutChangedMeta) {
    if (!meta.isUserInteraction || !panelRef.current) return;
    const { asPercentage, inPixels } = panelRef.current.getSize();
    saveSize(key, defaultSize.endsWith("%") ? `${asPercentage.toFixed(1)}%` : `${Math.round(inPixels)}px`);
  }

  function reset() {
    saveSize(key, null);
    panelRef.current?.resize(defaultSize);
  }

  return { panelRef, defaultSize, onLayoutChanged, reset };
}
