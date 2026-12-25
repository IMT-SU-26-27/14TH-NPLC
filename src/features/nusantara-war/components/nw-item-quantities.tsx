"use client";

import { useI18n } from "@/hooks/use-i18n";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { NwItemQuantitiesProps } from "@/types/nusantara-war";

// How many of each item to use. The value holds only items above zero, the way the database wants it.
export function NwItemQuantities({ items, value, disabled, onChange }: NwItemQuantitiesProps) {
  const { t } = useI18n();
  if (items.length === 0) return <p className="text-muted-foreground text-sm">{t("nw.item.none")}</p>;

  function set(id: number, text: string, max: number) {
    const qty = Math.min(max, Math.max(0, Math.floor(Number(text)) || 0));
    onChange(Object.fromEntries([...Object.entries(value).filter(([key]) => key !== String(id)), ...(qty > 0 ? [[id, qty]] : [])]));
  }

  return (
    <FieldGroup className="gap-3">
      {items.map((item) => (
        <Field key={item.id} orientation="horizontal">
          <FieldLabel htmlFor={`use-${item.id}`} className="flex-1">
            {item.name}
          </FieldLabel>
          <FieldDescription>{t("nw.item.has", { qty: item.qty })}</FieldDescription>
          <Input
            id={`use-${item.id}`}
            type="number"
            inputMode="numeric"
            min={0}
            max={item.qty}
            value={value[item.id] ?? 0}
            disabled={disabled}
            onChange={(e) => set(item.id, e.target.value, item.qty)}
            className="w-20 tabular-nums"
          />
        </Field>
      ))}
    </FieldGroup>
  );
}
