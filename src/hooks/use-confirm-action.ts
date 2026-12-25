"use client";

import { useState, useTransition } from "react";
import { unstable_rethrow } from "next/navigation";
import { toast } from "sonner";
import { useI18n } from "@/hooks/use-i18n";
import type { ActionResult } from "@/types";

// State for a confirm dialog whose action calls a Server Action and reports the result as a toast.
// Messages are dictionary keys.
export function useConfirmAction() {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const { t } = useI18n();

  function run(action: () => Promise<ActionResult<unknown>>, successKey: string) {
    startTransition(async () => {
      // Uncaught, a dropped connection would replace the page with the error page. A redirect still goes through.
      const result = await action().catch((error): ActionResult<unknown> => {
        unstable_rethrow(error);
        return { ok: false, message: "errors.generic" };
      });
      if (result.ok) {
        toast.success(t(result.message ?? successKey, result.params));
        setOpen(false);
      } else {
        toast.error(t(result.message, result.params));
      }
    });
  }

  return { open, setOpen, pending, run };
}
