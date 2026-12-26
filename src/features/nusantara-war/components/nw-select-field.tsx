"use client";

import { useI18n } from "@/hooks/use-i18n";
import { Field, FieldLabel } from "@/components/ui/field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { NwSelectFieldProps } from "@/types/nusantara-war";

export function NwSelectField({ name, label, items, defaultValue, value, onValueChange }: NwSelectFieldProps) {
  const { t } = useI18n();
  // The chosen item has left the list. Base UI then goes back to the first value by itself (reason "none"), which would
  // aim a deal or an event at somebody else. The field stays empty until a person picks again.
  const gone = !!value && !items.some((item) => item.value === value);
  return (
    <Field>
      <FieldLabel>{label}</FieldLabel>
      <Select
        name={name}
        items={items}
        {...(value === undefined ? { defaultValue } : { value: gone ? null : value || null })}
        onValueChange={(next, { reason }) => !(gone && reason === "none") && onValueChange?.(String(next ?? ""))}
      >
        <SelectTrigger className="w-full" aria-label={label}>
          <SelectValue placeholder={t("nw.pick")} />
        </SelectTrigger>
        <SelectContent>
          {items.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  );
}
