import type { OutsideFullscreen } from "@/types/cp";

// Since when the team is out of fullscreen, as recorded by the focus monitor in the contest layout. The notices count
// down from it, so opening another problem never restarts the countdown. Null while in fullscreen or not recorded.
let outside: OutsideFullscreen | null = null;
const listeners = new Set<() => void>();

export function getOutsideFullscreen(): OutsideFullscreen | null {
  return outside;
}

export function setOutsideFullscreen(value: OutsideFullscreen | null) {
  outside = value;
  listeners.forEach((listener) => listener());
}

export function subscribeOutsideFullscreen(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
