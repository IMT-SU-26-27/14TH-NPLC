import type { SyntheticEvent } from "react";
import type { FormState } from "@/types";

// onReset for a <form action={action}>: React resets such a form once the action has run, also when it returned an
// error, and everything typed would be gone. After a success the reset stays, so the form follows the saved values.
export function keepInputOnError(state: FormState) {
  return (event: SyntheticEvent) => {
    if (state.status === "error") event.preventDefault();
  };
}
