"use client";

import { useI18n } from "@/hooks/use-i18n";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { NwRoundRow } from "@/features/nusantara-war/components/nw-round-row";
import type { NwRoundsTableProps } from "@/types/nusantara-war";

export function NwRoundsTable({ rounds }: NwRoundsTableProps) {
  const { t } = useI18n();

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("nw.admin.rounds.title")}</CardTitle>
        <CardDescription>{t("nw.admin.rounds.lead")}</CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("nw.admin.rounds.round")}</TableHead>
              <TableHead>{t("nw.admin.rounds.minutes")}</TableHead>
              <TableHead>{t("nw.admin.rounds.multiplier")}</TableHead>
              <TableHead>{t("nw.admin.rounds.status")}</TableHead>
              <TableHead className="w-0">
                <span className="sr-only">{t("common.save")}</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rounds.map((round) => (
              <NwRoundRow key={round.number} round={round} />
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
