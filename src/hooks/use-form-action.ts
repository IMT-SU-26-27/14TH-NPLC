"use client";

import { useActionState } from "react";
import { unstable_rethrow } from "next/navigation";
import { errorState, initialFormState } from "@/lib/form";
import type { FormState } from "@/types";

// useActionState for a form that calls a Server Action. Uncaught, a dropped connection would replace the page, with
// everything typed on it, by the error page. A redirect still goes through.
export function useFormAction(serverAction: (prev: FormState, formData: FormData) => Promise<FormState>) {
  return useActionState(async (prev: FormState, formData: FormData) => {
    try {
      return await serverAction(prev, formData);
    } catch (error) {
      unstable_rethrow(error);
      return errorState("errors.generic");
    }
  }, initialFormState);
}
