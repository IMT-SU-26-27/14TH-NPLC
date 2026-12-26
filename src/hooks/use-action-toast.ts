"use client";

import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { useI18n } from "@/hooks/use-i18n";
import type { FormState } from "@/types";

// Shows a form action's message as a toast, once per result. Field errors show under their fields instead. A form with
// its own error Alert passes successOnly, one without room under its fields passes withFieldErrors.
export function useActionToast(state: FormState, { successOnly = false, withFieldErrors = false } = {}) {
  const { t } = useI18n();
  // Next.js keeps a page in memory and runs its effects again when the user comes back: the old message stays silent.
  const shown = useRef(state);

  useEffect(() => {
    if (shown.current === state) return;
    shown.current = state;
    if (state.status === "success" && state.message) toast.success(t(state.message, state.params));
    if (!successOnly && state.status === "error" && state.message && (withFieldErrors || !state.fieldErrors)) toast.error(t(state.message, state.params));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per action result
  }, [state]);
}
