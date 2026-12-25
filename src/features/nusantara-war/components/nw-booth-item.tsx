"use client";

import { useI18n } from "@/hooks/use-i18n";
import { NwTradeRow } from "@/features/nusantara-war/components/nw-trade-row";
import { NwTradeTable } from "@/features/nusantara-war/components/nw-trade-table";
import type { NwBoothPanelProps } from "@/types/nusantara-war";

export function NwBoothItem({ catalog, team, disabled, onDeal }: NwBoothPanelProps) {
  const { t } = useI18n();
  const free = Math.max(0, team.capacity - team.used);
  const owned = (id: number) => team.items.find((i) => i.id === id)?.qty ?? 0;
  // An item taken off the shelf can still be sold back.
  const items = [...catalog.items, ...team.items.filter((i) => !catalog.items.some((c) => c.id === i.id))];

  return (
    <NwTradeTable title={t("nw.booth.item")} lead={t("nw.item.lead", { free, pct: catalog.sell_pct })}>
      {items.map((item) => (
        <NwTradeRow
          key={item.id}
          name={item.name}
          note={t(`nw.item.effect.${item.kind}${item.is_percent ? "Percent" : ""}`, { amount: item.amount })}
          price={item.price}
          sellPct={catalog.sell_pct}
          owned={owned(item.id)}
          maxBuy={catalog.items.includes(item) ? Math.min(free, item.price > 0 ? Math.floor(team.cash / item.price) : free) : 0}
          teamName={team.name}
          disabled={disabled}
          dealFor={(qty) => ({ type: "item_trade", itemId: item.id, qty, price: item.price, sellPct: catalog.sell_pct })}
          onDeal={onDeal}
        />
      ))}
    </NwTradeTable>
  );
}
