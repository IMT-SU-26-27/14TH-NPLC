import Link from "next/link";
import { PrinterIcon, UsersIcon } from "lucide-react";
import { setupNwTeams } from "@/lib/actions/admin-nusantara-war";
import { localePath } from "@/lib/i18n/config";
import { cn } from "@/lib/utils";
import { getT } from "@/lib/i18n/get-dictionary";
import { formatMoney } from "@/lib/nusantara-war/format";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { NwConfirmButton } from "@/features/nusantara-war/components/nw-confirm-button";
import type { NwTeamsCardProps } from "@/types/nusantara-war";

export function NwTeamsCard({ teams, started, maxHp, lang }: NwTeamsCardProps) {
  const t = getT(lang);

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("nw.admin.teams.title", { count: teams.length })}</CardTitle>
        <CardDescription>{t(started ? "nw.admin.teams.leadStarted" : "nw.admin.teams.lead")}</CardDescription>
        <CardAction className="flex flex-wrap gap-2">
          {teams.length > 0 && (
            <Link prefetch={false} href={localePath(lang, "/admin/rally/nusantara-war/cards")} className={cn(buttonVariants({ variant: "outline" }))}>
              <PrinterIcon />
              {t("nw.admin.teams.cards")}
            </Link>
          )}
          {!started && <NwConfirmButton texts="nw.admin.teams.setup" action={setupNwTeams} variant="default" size="default" />}
        </CardAction>
      </CardHeader>
      <CardContent>
        {teams.length === 0 ? (
          <Empty className="border">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <UsersIcon />
              </EmptyMedia>
              <EmptyTitle>{t("nw.admin.teams.emptyTitle")}</EmptyTitle>
              <EmptyDescription>{t("nw.admin.teams.emptyDescription")}</EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("nw.admin.teams.code")}</TableHead>
                <TableHead>{t("nw.admin.teams.team")}</TableHead>
                <TableHead className="text-right">{t("nw.admin.teams.cash")}</TableHead>
                <TableHead className="text-right">{t("nw.admin.teams.hp")}</TableHead>
                <TableHead className="text-right">{t("nw.admin.teams.shield")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {teams.map((team) => (
                <TableRow key={team.registration_id}>
                  <TableCell className="font-mono font-medium">{team.code}</TableCell>
                  <TableCell>
                    <div className="font-medium">{team.team_name}</div>
                    {team.school && <div className="text-muted-foreground text-xs">{team.school}</div>}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{formatMoney(team.cash)}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {team.hp}/{maxHp}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{team.shield}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
