"use client";

import { formatClock } from "@/lib/format";
import { useI18n } from "@/hooks/use-i18n";
import { NwTradeRow } from "@/features/nusantara-war/components/nw-trade-row";
import { NwTradeTable } from "@/features/nusantara-war/components/nw-trade-table";
import type { NwBoothPanelProps } from "@/types/nusantara-war";

export function NwBoothInvestment({ catalog, team, disabled, onDeal }: NwBoothPanelProps) {
  const { t } = useI18n();
  // As round time left, so the LO can compare it with the clock above.
  const { clock, next_price_change_sec: next } = catalog;
  const changesAt = clock.round !== null && next !== null && next < clock.duration ? formatClock(clock.duration - next) : null;

  return (
    <NwTradeTable
      title={t("nw.booth.investment")}
      lead={changesAt ? t("nw.investment.lead", { time: changesAt }) : t("nw.investment.leadLast")}
    >
      {(catalog.assets ?? []).map((asset) => (
        <NwTradeRow
          key={asset.id}
          name={asset.name}
          price={asset.trade_price}
          sellPrice={asset.trade_price}
          owned={team.holdings.find((h) => h.asset_id === asset.id)?.units ?? 0}
          maxBuy={Math.floor(team.cash / asset.trade_price)}
          teamName={team.name}
          disabled={disabled}
          dealFor={(units) => ({ type: "asset_trade", assetId: asset.id, units, price: asset.trade_price })}
          onDeal={onDeal}
        />
      ))}
    </NwTradeTable>
  );
}
