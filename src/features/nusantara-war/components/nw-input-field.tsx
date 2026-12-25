"use client";

import { useI18n } from "@/hooks/use-i18n";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { NwInputFieldProps } from "@/types/nusantara-war";

export function NwInputField({ name, label, hint, errors, id = `nw-${name}`, ...input }: NwInputFieldProps) {
  const { fieldErrors } = useI18n();

  return (
    <Field data-invalid={!!errors[name]}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input id={id} name={name} aria-invalid={!!errors[name]} className={input.type === "number" ? "tabular-nums" : undefined} {...input} />
      {hint && <FieldDescription>{hint}</FieldDescription>}
      <FieldError errors={fieldErrors(errors[name])} />
    </Field>
  );
}
