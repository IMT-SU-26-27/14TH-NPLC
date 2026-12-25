import { CalendarClockIcon } from "lucide-react";
import { endNwEvent } from "@/lib/actions/admin-nusantara-war";
import { getT } from "@/lib/i18n/get-dictionary";
import { formatClock } from "@/lib/format";
import { nwEventText } from "@/lib/nusantara-war/event-text";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { NwConfirmButton } from "@/features/nusantara-war/components/nw-confirm-button";
import type { NwEventsTableProps } from "@/types/nusantara-war";

const VARIANT = { scheduled: "outline", running: "default", done: "secondary", stopped: "secondary", cancelled: "secondary" } as const;

export function NwEventsTable({ events, options, lang }: NwEventsTableProps) {
  const t = getT(lang);

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("nw.admin.events.listTitle")}</CardTitle>
        <CardDescription>{t("nw.admin.events.listLead")}</CardDescription>
      </CardHeader>
      <CardContent>
        {events.length === 0 ? (
          <Empty className="border">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <CalendarClockIcon />
              </EmptyMedia>
              <EmptyTitle>{t("nw.admin.events.emptyTitle")}</EmptyTitle>
              <EmptyDescription>{t("nw.admin.events.emptyDescription")}</EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("nw.admin.events.time")}</TableHead>
                <TableHead>{t("nw.admin.events.event")}</TableHead>
                <TableHead>{t("nw.admin.rounds.status")}</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {events.map((event) => {
                // A scheduled event that broke a rule is marked done, with the reason instead of a result.
                const failed = !!event.result && typeof event.result === "object" && "error" in event.result;
                return (
                  <TableRow key={event.id}>
                    <TableCell className="tabular-nums">
                      {event.round === null ? "–" : `${t("nw.admin.booths.round", { round: event.round })} · ${formatClock(event.start_sec ?? 0)}`}
                    </TableCell>
                    <TableCell className="min-w-56 whitespace-normal">
                      <div className="font-medium">{nwEventText(event, options, t)}</div>
                      {event.announce && <div className="text-muted-foreground text-sm">{event.announcement}</div>}
                    </TableCell>
                    <TableCell>
                      <Badge variant={failed ? "destructive" : VARIANT[event.status]}>{t(`nw.admin.events.status.${failed ? "failed" : event.status}`)}</Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      {event.status === "scheduled" && <NwConfirmButton texts="nw.admin.events.cancel" action={endNwEvent.bind(null, event.id, "cancel")} />}
                      {event.status === "running" && event.type === "investment" && (
                        <NwConfirmButton texts="nw.admin.events.stop" action={endNwEvent.bind(null, event.id, "stop")} />
                      )}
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
