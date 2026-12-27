"use client";

import { cn } from "@/lib/utils";
import { useI18n } from "@/hooks/use-i18n";
import { useNwLive } from "@/hooks/use-nw-live";
import { useSpreadRefresh } from "@/hooks/use-spread-refresh";
import { NwDisplayFrame } from "@/features/nusantara-war/components/nw-display-frame";
import type { NwRegionsDisplayProps } from "@/types/nusantara-war";

// All 150 regions on one hall screen, by island, with the code of the team that owns each one.
// shortcut: a list instead of a drawn map, until the committee has the map image.
export function NwRegionsDisplay({ regions, clock, ticker, seen }: NwRegionsDisplayProps) {
  const { t } = useI18n();
  const { refresh } = useSpreadRefresh(1500, true);
  useNwLive(["game", "monitor"], seen, refresh);
  const islands = [...new Set(regions.map((r) => r.island))];

  return (
    <NwDisplayFrame title={t("nw.monitor.regions", { owned: regions.filter((r) => r.owner_code).length, count: regions.length })} clock={clock} ticker={ticker}>
      <div className="h-full columns-8 gap-6 [column-fill:auto]">
        {islands.map((island) => (
          <section key={island}>
            <h2 className="font-heading flex h-9 break-inside-avoid break-after-avoid items-end pb-1 text-lg font-semibold">{island}</h2>
            <ul>
              {regions
                .filter((r) => r.island === island)
                .map((region) => (
                  <li key={region.id} className="flex h-9 break-inside-avoid items-center justify-between gap-2 border-b">
                    <span className={cn("truncate", region.owner_code ? "font-medium" : "text-muted-foreground")}>{region.name}</span>
                    {region.owner_code && (
                      <span className="bg-primary text-primary-foreground shrink-0 rounded-md px-2 font-mono text-lg font-semibold">{region.owner_code}</span>
                    )}
                  </li>
                ))}
            </ul>
          </section>
        ))}
      </div>
    </NwDisplayFrame>
  );
}
