"use client";

import { useSyncExternalStore } from "react";

const CHANGED = "read-mark";

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGED, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CHANGED, onChange);
    window.removeEventListener("storage", onChange);
  };
}

function read(key: string) {
  try {
    return Number(localStorage.getItem(key) ?? 0);
  } catch {
    return 0; // Storage is blocked: everything counts as new.
  }
}

// The id of the newest message this device has opened, kept on the device. The server render counts nothing as new.
export function useReadMark(key: string) {
  const mark = useSyncExternalStore(subscribe, () => read(key), () => Infinity);

  function markRead(id: number) {
    try {
      localStorage.setItem(key, String(id));
    } catch {
      return;
    }
    window.dispatchEvent(new Event(CHANGED));
  }

  return [mark, markRead] as const;
}
