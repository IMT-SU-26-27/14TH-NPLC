"use client";

import { useI18n } from "@/hooks/use-i18n";
import { Field, FieldLabel } from "@/components/ui/field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { NwSelectFieldProps } from "@/types/nusantara-war";

export function NwSelectField({ name, label, items, defaultValue, value, onValueChange }: NwSelectFieldProps) {
  const { t } = useI18n();
  return (
    <Field>
      <FieldLabel>{label}</FieldLabel>
      <Select
        name={name}
        items={items}
        {...(value === undefined ? { defaultValue } : { value: value || null })}
        onValueChange={(next) => onValueChange?.(String(next ?? ""))}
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
