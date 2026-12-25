"use client";

import { useEffect } from "react";
import { toast } from "sonner";
import { useI18n } from "@/hooks/use-i18n";
import type { FormState } from "@/types";

// Shows a form action's message as a toast, once per result. Field errors show under their fields instead. A form with
// its own error Alert passes successOnly.
export function useActionToast(state: FormState, { successOnly = false } = {}) {
  const { t } = useI18n();

  useEffect(() => {
    if (state.status === "success" && state.message) toast.success(t(state.message));
    if (!successOnly && state.status === "error" && state.message && !state.fieldErrors) toast.error(t(state.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per action result
  }, [state]);
}
