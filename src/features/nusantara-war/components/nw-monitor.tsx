"use client";

import { LockIcon } from "lucide-react";
import { formatMoney } from "@/lib/nusantara-war/format";
import { useI18n } from "@/hooks/use-i18n";
import { useNwLive } from "@/hooks/use-nw-live";
import { useRotatingPage } from "@/hooks/use-rotating-page";
import { useSpreadRefresh } from "@/hooks/use-spread-refresh";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { BlurredLeaderboard } from "@/components/shared/blurred-leaderboard";
import { NwDisplayFrame } from "@/features/nusantara-war/components/nw-display-frame";
import { NwPriceChart } from "@/features/nusantara-war/components/nw-price-chart";
import type { NwMonitorProps } from "@/types/nusantara-war";

// As many rows as fit beside the charts at 1920x1080; the screen takes turns with the rest.
const TEAMS_SHOWN = 14;

export function NwMonitor({ state, seen }: NwMonitorProps) {
  const { t } = useI18n();
  const { refresh } = useSpreadRefresh(1500, true);
  useNwLive(["game", "monitor"], seen, refresh);
  const { clock, leaderboard, assets, metric } = state;
  const pageCount = Math.ceil(leaderboard.length / TEAMS_SHOWN);
  const page = useRotatingPage(pageCount);
  const headers = [t("cp.contest.board.colRank"), t("cp.contest.board.colTeam"), t(`nw.admin.settings.metric.${metric}`)];

  return (
    <NwDisplayFrame title={t("nw.admin.title")} clock={clock} ticker={state.ticker}>
      <div className="grid h-full grid-cols-[1.4fr_1fr] gap-8">
        <div className="space-y-3 [&_[data-slot=table-row]]:h-[52px] [&_[data-slot=table]]:text-2xl">
          {state.leaderboard_closed ? (
            <>
              <Alert className="p-5 text-2xl [&>svg]:size-7!">
                <LockIcon />
                <AlertTitle>{t("nw.monitor.closed")}</AlertTitle>
              </Alert>
              <BlurredLeaderboard headers={headers} />
            </>
          ) : (
            <>
              <div className="bg-card overflow-hidden rounded-xl border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-24 pl-6">{headers[0]}</TableHead>
                      <TableHead>{headers[1]}</TableHead>
                      <TableHead className="pr-6 text-right">{headers[2]}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {leaderboard.slice((page - 1) * TEAMS_SHOWN, page * TEAMS_SHOWN).map((row) => (
                      <TableRow key={row.code}>
                        <TableCell className="py-0 pl-6 font-semibold tabular-nums">{row.rank}</TableCell>
                        <TableCell className="w-full max-w-0 truncate py-0">
                          <span className="text-muted-foreground mr-3 font-mono">{row.code}</span>
                          <span className="font-medium">{row.name}</span>
                        </TableCell>
                        <TableCell className="py-0 pr-6 text-right font-semibold tabular-nums">{formatMoney(row.score)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              {pageCount > 1 && (
                <p className="text-right text-lg font-medium tabular-nums">{t("cp.leaderboardSummary", { count: leaderboard.length, page, pages: pageCount })}</p>
              )}
            </>
          )}
        </div>
        <div className="flex min-h-0 flex-col gap-4">
          {assets.map((asset) => (
            <NwPriceChart key={asset.id} asset={asset} duration={clock.round === null ? 1 : clock.duration} />
          ))}
        </div>
      </div>
    </NwDisplayFrame>
  );
}
