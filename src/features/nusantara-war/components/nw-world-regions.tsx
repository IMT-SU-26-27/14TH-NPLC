"use client";

import { formatMoney } from "@/lib/nusantara-war/format";
import { useI18n } from "@/hooks/use-i18n";
import { useNwRegionFilter } from "@/hooks/use-nw-region-filter";
import { NwRegionFilter } from "@/features/nusantara-war/components/nw-region-filter";
import type { NwWorldRegionsProps } from "@/types/nusantara-war";

export function NwWorldRegions({ regions }: NwWorldRegionsProps) {
  const { t } = useI18n();
  const { shown, filter } = useNwRegionFilter(regions);

  return (
    <div className="space-y-3">
      <NwRegionFilter {...filter} />
      <p className="text-muted-foreground text-sm">{t("nw.world.summary", { count: shown.length, owned: shown.filter((r) => r.owner_code).length })}</p>
      {shown.length === 0 ? (
        <p className="text-muted-foreground py-6 text-center text-sm">{t("nw.region.noMatch")}</p>
      ) : (
        <ul className="bg-card divide-y rounded-xl border">
          {shown.map((region) => (
            <li key={region.id} className="flex items-center justify-between gap-4 px-4 py-3">
              <div className="min-w-0">
                <p className="font-medium break-words">{region.name}</p>
                <p className="text-muted-foreground text-sm">
                  {region.province} · {t(`nw.region.size.${region.size}`)} · {formatMoney(region.value)}
                </p>
              </div>
              <div className="max-w-[45%] shrink-0 text-right text-sm">
                {region.owner_code ? (
                  <>
                    <p className="font-mono font-semibold">{region.owner_code}</p>
                    <p className="truncate">{region.owner_name}</p>
                  </>
                ) : (
                  <p className="text-muted-foreground">{t("nw.region.free")}</p>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
