"use client";

import { formatMoney } from "@/lib/nusantara-war/format";
import { useI18n } from "@/hooks/use-i18n";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { NwDealButton } from "@/features/nusantara-war/components/nw-deal-button";
import type { NwBoothPanelProps } from "@/types/nusantara-war";

export function NwBoothNews({ catalog, team, disabled, onDeal }: NwBoothPanelProps) {
  const { t } = useI18n();
  const { news, news_price: price } = catalog;

  return (
    <Card>
      <CardHeader>
        <CardTitle>{news ? t("nw.news.ofRound", { round: news.round }) : t("nw.errors.news_unavailable")}</CardTitle>
        <CardDescription>{t(team.news_bought ? "nw.errors.news_bought" : "nw.news.boothHint")}</CardDescription>
      </CardHeader>
      {news && !team.news_bought && (
        <CardContent className="flex flex-wrap items-center justify-between gap-4">
          <span className="text-2xl font-semibold tabular-nums">{formatMoney(price)}</span>
          <NwDealButton
            deal={{ type: "news_buy", price }}
            label={t("nw.news.buy")}
            description={t("nw.deal.confirm.news_buy", { team: team.name, amount: formatMoney(price) })}
            disabled={disabled || team.cash < price}
            onDeal={onDeal}
          />
        </CardContent>
      )}
    </Card>
  );
}
