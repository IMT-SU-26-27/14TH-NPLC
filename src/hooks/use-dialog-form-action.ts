"use client";

import { useState } from "react";
import { toast } from "sonner";
import { initialFormState } from "@/lib/form";
import { sayWhenSlow } from "@/lib/rally/feedback";
import { useFormAction } from "@/hooks/use-form-action";
import { useI18n } from "@/hooks/use-i18n";
import type { FormState } from "@/types";

// A dialog holding a form: on success it shows the action's message as a toast and closes.
export function useDialogFormAction(serverAction: (prev: FormState, formData: FormData) => Promise<FormState>) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  // The answer that was already there when the dialog opened: its error belongs to the last time.
  const [old, setOld] = useState<FormState | null>(null);
  const [state, action, pending] = useFormAction(async (prev: FormState, formData: FormData) => {
    const next = await sayWhenSlow(t("rally.lo.noAnswer"), serverAction(prev, formData));
    if (next.status === "success" && next.message) {
      toast.success(t(next.message));
      setOpen(false);
    }
    return next;
  });

  function changeOpen(next: boolean) {
    // Closed during a save and opened again, the late answer would close it with new text in it.
    if (!next && pending) return;
    if (next) setOld(state);
    setOpen(next);
  }

  return { open, setOpen: changeOpen, state: state === old ? initialFormState : state, action, pending };
}
