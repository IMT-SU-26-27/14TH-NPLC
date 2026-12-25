"use client";

import { useI18n } from "@/hooks/use-i18n";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { NwTradeTableProps } from "@/types/nusantara-war";

export function NwTradeTable({ title, lead, children }: NwTradeTableProps) {
  const { t } = useI18n();

  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{lead}</CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("nw.deal.name")}</TableHead>
              <TableHead className="text-right">{t("nw.deal.price")}</TableHead>
              <TableHead className="hidden text-right sm:table-cell">{t("nw.deal.owned")}</TableHead>
              <TableHead className="text-right">{t("nw.deal.qty")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>{children}</TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
