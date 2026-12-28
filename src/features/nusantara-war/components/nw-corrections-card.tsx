import { ClipboardCheckIcon } from "lucide-react";
import { resolveNwCorrection } from "@/lib/actions/admin-nusantara-war";
import { formatTimestamp } from "@/lib/format";
import { getT } from "@/lib/i18n/get-dictionary";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { NwConfirmButton } from "@/features/nusantara-war/components/nw-confirm-button";
import type { NwCorrectionsCardProps } from "@/types/nusantara-war";

export function NwCorrectionsCard({ corrections, lang }: NwCorrectionsCardProps) {
  const t = getT(lang);

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("nw.admin.corrections.title")}</CardTitle>
        <CardDescription>{t("nw.admin.corrections.lead")}</CardDescription>
      </CardHeader>
      <CardContent>
        {corrections.length === 0 ? (
          <Empty className="border">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <ClipboardCheckIcon />
              </EmptyMedia>
              <EmptyTitle>{t("nw.admin.corrections.emptyTitle")}</EmptyTitle>
              <EmptyDescription>{t("nw.admin.corrections.emptyDescription")}</EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("nw.admin.teams.team")}</TableHead>
                <TableHead>{t("nw.admin.corrections.change")}</TableHead>
                <TableHead className="max-sm:hidden">{t("nw.post.reason")}</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {corrections.map((row) => {
                const change = `${t(`nw.outcome.${row.from}`)} → ${t(`nw.outcome.${row.outcome}`)}`;
                // The list moves when a request arrives: the dialog says which one was pressed.
                const params = { what: `${row.code} · ${row.post}: ${change}` };
                return (
                  <TableRow key={row.id}>
                    <TableCell className="max-sm:whitespace-normal">
                      <div className="font-mono font-medium">{row.code}</div>
                      <div className="text-muted-foreground text-xs">
                        {row.post} · {formatTimestamp(row.created_at, lang)}
                      </div>
                    </TableCell>
                    <TableCell className="whitespace-normal">
                      {/* Once applied, the result already holds the new outcome. */}
                      {row.status === "applied" ? t(`nw.outcome.${row.outcome}`) : change}
                      <div className="text-muted-foreground text-xs sm:hidden">{row.reason}</div>
                    </TableCell>
                    <TableCell className="min-w-48 whitespace-normal max-sm:hidden">{row.reason}</TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-2 max-sm:flex-col">
                        {row.status === "pending" ? (
                          <>
                            <NwConfirmButton texts="nw.admin.corrections.apply" params={params} action={resolveNwCorrection.bind(null, row.id, true)} variant="default" />
                            <NwConfirmButton texts="nw.admin.corrections.reject" params={params} action={resolveNwCorrection.bind(null, row.id, false)} />
                          </>
                        ) : (
                          <Badge variant="secondary">{t(`nw.correction.${row.status}`)}</Badge>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
