"use client";

import { ArrowRightIcon, RotateCwIcon } from "lucide-react";
import { formatMoney } from "@/lib/nusantara-war/format";
import { useI18n } from "@/hooks/use-i18n";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { NwTeamSummaryProps } from "@/types/nusantara-war";

export function NwTeamSummary({ team, onNext, onReload, disabled }: NwTeamSummaryProps) {
  const { t } = useI18n();

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-2xl wrap-anywhere">{team.name}</CardTitle>
        <CardDescription className="font-mono text-base">{team.code}</CardDescription>
        <CardAction className="flex gap-2">
          <Button variant="outline" size="icon" disabled={disabled} onClick={onReload} aria-label={t("common.reload")}>
            <RotateCwIcon />
          </Button>
          <Button disabled={disabled} onClick={onNext}>
            {t("rally.lo.nextTeam")}
            <ArrowRightIcon />
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent>
        <dl className="flex flex-wrap gap-x-10 gap-y-3">
          <div>
            <dt className="text-muted-foreground text-sm">{t("nw.team.cash")}</dt>
            <dd className="text-xl font-semibold tabular-nums">{formatMoney(team.cash)}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground text-sm">{t("nw.team.inventory")}</dt>
            <dd className="text-xl font-semibold tabular-nums">
              {team.used}/{team.capacity}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground text-sm">{t("nw.team.regions")}</dt>
            <dd className="text-xl font-semibold tabular-nums">{team.regions.length}</dd>
          </div>
        </dl>
      </CardContent>
    </Card>
  );
}
