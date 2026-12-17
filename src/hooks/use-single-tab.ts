"use client";

import { useEffect, useRef, useState } from "react";

const CHANNEL = "nplc-cp-tab";

// One contest tab per browser. A tab that opens while another one is active starts blocked; "use this tab" moves the
// contest there and blocks the others. Switching between two contest tabs would otherwise log every switch as leaving
// the contest page. Tabs of one browser share the device id, so the one-device lock does not see them.
// shortcut: two tabs opened in the same instant may both end up blocked; either one's "use this tab" fixes it.
export function useSingleTab() {
  const [blocked, setBlocked] = useState(false);
  const channel = useRef<BroadcastChannel | null>(null);
  const active = useRef(true);

  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return;
    const ch = new BroadcastChannel(CHANNEL);
    channel.current = ch;
    ch.onmessage = (event: MessageEvent<string>) => {
      if (event.data === "hello" && active.current) ch.postMessage("taken");
      else if (event.data === "taken" || event.data === "take") {
        active.current = false;
        setBlocked(true);
      }
    };
    ch.postMessage("hello");
    return () => {
      ch.close();
      channel.current = null;
    };
  }, []);

  const takeOver = () => {
    active.current = true;
    setBlocked(false);
    channel.current?.postMessage("take");
  };

  return { blocked, takeOver };
}
