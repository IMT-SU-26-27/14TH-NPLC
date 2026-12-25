"use client";

import { ArrowRightIcon, GiftIcon, PackageXIcon } from "lucide-react";
import { formatMoney } from "@/lib/nusantara-war/format";
import { useI18n } from "@/hooks/use-i18n";
import { Button } from "@/components/ui/button";
import { Item, ItemContent, ItemDescription, ItemGroup, ItemTitle } from "@/components/ui/item";
import type { NwSavedResultsProps } from "@/types/nusantara-war";

// What the LO tells the teams right after saving: the money, and an item if one dropped.
export function NwSavedResults({ results, onNext }: NwSavedResultsProps) {
  const { t } = useI18n();

  return (
    <div className="space-y-6">
      <h2 className="font-heading text-center text-2xl font-semibold">{t("nw.post.saved")}</h2>
      <ItemGroup className="gap-3">
        {results.map((result) => (
          <Item key={result.result_id} variant="outline" className="bg-card">
            <ItemContent>
              <ItemTitle className="text-lg">
                <span className="font-mono">{result.code}</span> {result.name}
              </ItemTitle>
              <ItemDescription className="text-foreground text-base">
                {t(`nw.outcome.${result.outcome}`)} · <span className="font-semibold tabular-nums">+{formatMoney(result.reward)}</span>
              </ItemDescription>
              {result.drop && (
                <p className="flex items-center gap-2 font-medium">
                  {result.drop_status === "received" ? <GiftIcon className="size-4" /> : <PackageXIcon className="size-4" />}
                  {t(`nw.post.drop.${result.drop_status}`, { item: result.drop })}
                </p>
              )}
            </ItemContent>
          </Item>
        ))}
      </ItemGroup>
      <Button className="h-14 w-full text-base" onClick={onNext}>
        {t("rally.lo.nextTeam")}
        <ArrowRightIcon />
      </Button>
    </div>
  );
}
