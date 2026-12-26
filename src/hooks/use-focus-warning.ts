"use client";

import { useEffect, useState } from "react";
import { FOCUS_WARNING_EVENT } from "@/lib/cp/focus-warning";
import type { FocusWarning } from "@/types/cp";

// The latest warning for leaving the contest page, until the participant dismisses it.
export function useFocusWarning() {
  const [warning, setWarning] = useState<FocusWarning | null>(null);

  useEffect(() => {
    const show = (event: Event) => setWarning((event as CustomEvent<FocusWarning>).detail);
    window.addEventListener(FOCUS_WARNING_EVENT, show);
    return () => window.removeEventListener(FOCUS_WARNING_EVENT, show);
  }, []);

  return { warning, dismiss: () => setWarning(null) };
}
