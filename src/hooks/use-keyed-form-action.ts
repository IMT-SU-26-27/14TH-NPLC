"use client";

import { useRef } from "react";
import { useFormAction } from "@/hooks/use-form-action";
import type { FormState } from "@/types";

// A form that must not run twice: sent again after a lost connection it carries the same key, and the database answers
// from the first time. Any answer ends the key.
export function useKeyedFormAction(serverAction: (prev: FormState, formData: FormData) => Promise<FormState>) {
  const key = useRef<string | null>(null);
  return useFormAction(async (prev, formData) => {
    formData.set("key", (key.current ??= crypto.randomUUID()));
    const next = await serverAction(prev, formData);
    key.current = null;
    return next;
  });
}
