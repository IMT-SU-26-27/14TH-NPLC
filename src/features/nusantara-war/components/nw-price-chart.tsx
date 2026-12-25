"use client";

import { Line, LineChart, ReferenceLine, XAxis, YAxis } from "recharts";
import { formatClock } from "@/lib/format";
import { formatMoney } from "@/lib/nusantara-war/format";
import { useI18n } from "@/hooks/use-i18n";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer } from "@/components/ui/chart";
import type { NwPriceChartProps } from "@/types/nusantara-war";

// One asset per chart: their prices are too far apart for one axis. The dashed line is the base price.
export function NwPriceChart({ asset, duration }: NwPriceChartProps) {
  const { t, lang } = useI18n();
  const change = ((asset.trade_price - asset.base_price) / asset.base_price) * 100;
  const data = asset.ticks.map(([sec, price]) => ({ sec, price }));

  return (
    <Card className="min-h-0 flex-1 gap-2 py-4">
      <CardHeader>
        <CardTitle className="text-2xl">{asset.name}</CardTitle>
        <CardDescription className="text-lg tabular-nums">{t("nw.monitor.fromBase", { pct: change.toLocaleString(lang, { signDisplay: "exceptZero", maximumFractionDigits: 1 }) })}</CardDescription>
        <CardAction className="text-3xl font-semibold tabular-nums">{formatMoney(asset.trade_price)}</CardAction>
      </CardHeader>
      <CardContent className="min-h-0 flex-1">
        <ChartContainer config={{ price: { label: asset.name, color: "var(--chart-1)" } }} className="aspect-auto h-full w-full text-base">
          <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 8 }}>
            <XAxis dataKey="sec" type="number" domain={[0, duration]} tickLine={false} axisLine={false} tickFormatter={formatClock} minTickGap={48} />
            <YAxis domain={["auto", "auto"]} tickLine={false} axisLine={false} width={96} tickFormatter={formatMoney} tickCount={3} />
            <ReferenceLine y={asset.base_price} stroke="var(--muted-foreground)" strokeDasharray="6 6" ifOverflow="extendDomain" />
            <Line dataKey="price" stroke="var(--color-price)" strokeWidth={3} dot={false} isAnimationActive={false} />
          </LineChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
}
