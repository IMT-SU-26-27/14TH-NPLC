"use client";

import { useState } from "react";
import { formatMoney } from "@/lib/nusantara-war/format";
import { useI18n } from "@/hooks/use-i18n";
import { Input } from "@/components/ui/input";
import { TableCell, TableRow } from "@/components/ui/table";
import { NwDealButton } from "@/features/nusantara-war/components/nw-deal-button";
import type { NwTradeRowProps } from "@/types/nusantara-war";

// One thing to buy or sell by the piece: an item or an investment.
export function NwTradeRow({ name, note, price, sellPct, owned, maxBuy, teamName, disabled, dealFor, onDeal }: NwTradeRowProps) {
  const { t } = useI18n();
  const [text, setText] = useState("1");
  const qty = Number(text);
  const valid = Number.isInteger(qty) && qty > 0 && qty <= 1000;
  // Divided last and rounded once over the whole sale, like the database does.
  const sellTotal = Math.floor((price * qty * sellPct) / 100);
  const confirm = (kind: "buy" | "sell", amount: number) => t(`nw.deal.confirm.${kind}`, { team: teamName, qty, name, amount: formatMoney(amount) });

  return (
    <TableRow>
      <TableCell className="whitespace-normal">
        <div className="font-medium">{name}</div>
        {note && <div className="text-muted-foreground text-xs">{note}</div>}
        <div className="text-muted-foreground text-xs sm:hidden">{t("nw.deal.ownedCount", { count: owned })}</div>
      </TableCell>
      <TableCell className="text-right tabular-nums">{formatMoney(price)}</TableCell>
      <TableCell className="hidden text-right tabular-nums sm:table-cell">{owned}</TableCell>
      <TableCell>
        <div className="ml-auto flex w-28 flex-wrap justify-end gap-2 sm:w-auto">
          <Input
            type="number"
            inputMode="numeric"
            min={1}
            max={1000}
            value={text}
            onChange={(e) => setText(e.target.value)}
            aria-label={t("nw.deal.qtyOf", { name })}
            className="tabular-nums sm:w-20"
          />
          <NwDealButton
            deal={valid ? dealFor(qty) : null}
            label={t("nw.deal.buy")}
            description={confirm("buy", price * qty)}
            disabled={disabled || qty > maxBuy}
            onDeal={onDeal}
            onDone={() => setText("1")}
          />
          <NwDealButton
            deal={valid ? dealFor(-qty) : null}
            label={t("nw.deal.sell")}
            description={confirm("sell", sellTotal)}
            disabled={disabled || qty > owned}
            onDeal={onDeal}
            onDone={() => setText("1")}
            variant="outline"
          />
        </div>
      </TableCell>
    </TableRow>
  );
}
