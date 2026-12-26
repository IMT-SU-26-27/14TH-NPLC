"use client";

import { LogOutIcon } from "lucide-react";
import { useI18n } from "@/hooks/use-i18n";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { NwPostSlotProps } from "@/types/nusantara-war";

const OUTCOMES = ["win", "lose", "surrender"] as const;

export function NwPostSlot({ slot, outcome, disabled, onOutcome, onRelease }: NwPostSlotProps) {
  const { t } = useI18n();

  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle className="text-xl wrap-anywhere">{slot.name}</CardTitle>
        <CardDescription className="font-mono">{slot.code}</CardDescription>
        <CardAction>
          <Button variant="ghost" size="sm" disabled={disabled} onClick={onRelease}>
            <LogOutIcon />
            {t("nw.post.release")}
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent>
        <div role="group" aria-label={t("nw.post.resultOf", { team: slot.name })} className="grid grid-cols-3 gap-2">
          {OUTCOMES.map((value) => (
            <Button
              key={value}
              variant={outcome === value ? "default" : "outline"}
              aria-pressed={outcome === value}
              disabled={disabled}
              className="h-14 px-1"
              onClick={() => onOutcome(value)}
            >
              {t(`nw.outcome.${value}`)}
            </Button>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
