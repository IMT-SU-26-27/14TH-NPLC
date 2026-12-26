"use client";

import { formatMoney } from "@/lib/nusantara-war/format";
import { useI18n } from "@/hooks/use-i18n";
import { useNwRegionFilter } from "@/hooks/use-nw-region-filter";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { NwDealButton } from "@/features/nusantara-war/components/nw-deal-button";
import { NwRegionFilter } from "@/features/nusantara-war/components/nw-region-filter";
import type { NwBoothPanelProps } from "@/types/nusantara-war";

export function NwBoothRegion({ catalog, team, disabled, onDeal }: NwBoothPanelProps) {
  const { t } = useI18n();
  const { shown, filter } = useNwRegionFilter(catalog.regions ?? []);
  const sellPrice = (value: number) => formatMoney(Math.floor((value * catalog.sell_pct) / 100));

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[1fr_1.6fr]">
      <Card>
        <CardHeader>
          <CardTitle>{t("nw.region.owned")}</CardTitle>
          <CardDescription>{t("nw.region.sellHint", { pct: catalog.sell_pct })}</CardDescription>
        </CardHeader>
        <CardContent>
          {team.regions.length === 0 ? (
            <p className="text-muted-foreground text-sm">{t("nw.region.none")}</p>
          ) : (
            <Table>
              <TableBody>
                {team.regions.map((region) => (
                  <TableRow key={region.id}>
                    <TableCell className="whitespace-normal">
                      <div className="font-medium">{region.name}</div>
                      <div className="text-muted-foreground text-xs">{t(`nw.region.size.${region.size}`)}</div>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{sellPrice(region.value)}</TableCell>
                    <TableCell className="text-right">
                      <NwDealButton
                        deal={{ type: "region_sell", regionId: region.id, price: region.value, sellPct: catalog.sell_pct }}
                        label={t("nw.deal.sell")}
                        description={t("nw.deal.confirm.region_sell", { team: team.name, region: region.name, amount: sellPrice(region.value) })}
                        disabled={disabled}
                        onDeal={onDeal}
                        variant="outline"
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("nw.region.buyTitle")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <NwRegionFilter {...filter} />
          <div className="max-h-[32rem] overflow-y-auto rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("nw.booth.region")}</TableHead>
                  <TableHead className="hidden sm:table-cell">{t("nw.region.sizeLabel")}</TableHead>
                  <TableHead className="text-right">{t("nw.region.value")}</TableHead>
                  <TableHead className="text-right">{t("nw.region.owner")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {shown.map((region) => (
                  <TableRow key={region.id}>
                    <TableCell className="whitespace-normal">
                      <div className="font-medium">{region.name}</div>
                      <div className="text-muted-foreground text-xs">
                        {region.province}
                        <span className="sm:hidden"> · {t(`nw.region.size.${region.size}`)}</span>
                      </div>
                    </TableCell>
                    <TableCell className="hidden sm:table-cell">{t(`nw.region.size.${region.size}`)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatMoney(region.value)}</TableCell>
                    <TableCell className="text-right">
                      {region.owner_code ? (
                        <span className="font-mono">{region.owner_code}</span>
                      ) : (
                        <NwDealButton
                          deal={{ type: "region_buy", regionId: region.id, price: region.value }}
                          label={t("nw.deal.buy")}
                          description={t("nw.deal.confirm.region_buy", { team: team.name, region: region.name, amount: formatMoney(region.value) })}
                          disabled={disabled || team.cash < region.value}
                          onDeal={onDeal}
                        />
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {shown.length === 0 && <p className="text-muted-foreground p-4 text-center text-sm">{t("nw.region.noMatch")}</p>}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
