"use client";

import { formatTimestamp } from "@/lib/format";
import { formatMoney } from "@/lib/nusantara-war/format";
import { useI18n } from "@/hooks/use-i18n";
import { Badge } from "@/components/ui/badge";
import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemTitle } from "@/components/ui/item";
import { NwCorrectionDialog } from "@/features/nusantara-war/components/nw-correction-dialog";
import type { NwPostResultsProps } from "@/types/nusantara-war";

export function NwPostResults({ results, onChanged }: NwPostResultsProps) {
  const { t, lang } = useI18n();
  if (results.length === 0) return null;

  return (
    <section className="space-y-3">
      <h2 className="font-heading font-semibold">{t("nw.post.recent")}</h2>
      <ItemGroup className="gap-2">
        {results.map((result) => (
          <Item key={result.id} variant="outline" size="sm" className="bg-card">
            <ItemContent>
              <ItemTitle>
                <span className="font-mono">{result.code}</span> {result.name}
              </ItemTitle>
              <ItemDescription className="tabular-nums">
                {t(`nw.outcome.${result.outcome}`)} · +{formatMoney(result.reward)}
                {result.drop_status === "received" && ` · ${result.drop_item}`} · {formatTimestamp(result.created_at, lang)}
              </ItemDescription>
            </ItemContent>
            <ItemActions>
              {result.correction === "pending" ? (
                <Badge variant="outline">{t("nw.correction.pending")}</Badge>
              ) : (
                <NwCorrectionDialog result={result} onChanged={onChanged} />
              )}
            </ItemActions>
          </Item>
        ))}
      </ItemGroup>
    </section>
  );
}
