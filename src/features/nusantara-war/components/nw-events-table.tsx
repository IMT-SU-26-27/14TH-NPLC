import { CalendarClockIcon } from "lucide-react";
import { endNwEvent } from "@/lib/actions/admin-nusantara-war";
import { getT } from "@/lib/i18n/get-dictionary";
import { formatClock } from "@/lib/format";
import { nwEventError, nwEventText } from "@/lib/nusantara-war/event-text";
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
                const error = nwEventError(event, t);
                const time = event.round === null ? "–" : `${t("nw.admin.booths.round", { round: event.round })} · ${formatClock(event.start_sec ?? 0)}`;
                const text = nwEventText(event, options, t);
                // The list moves when an event is added: the dialog says which one was pressed.
                const params = { what: `${time} · ${text}` };
                return (
                  <TableRow key={event.id}>
                    <TableCell className="tabular-nums">{time}</TableCell>
                    <TableCell className="min-w-56 whitespace-normal">
                      <div className="font-medium">{text}</div>
                      {event.announce && <div className="text-muted-foreground text-sm">{event.announcement}</div>}
                    </TableCell>
                    <TableCell>
                      <Badge variant={error ? "destructive" : VARIANT[event.status]}>{t(`nw.admin.events.status.${error ? "failed" : event.status}`)}</Badge>
                      {error && <div className="text-destructive mt-1 max-w-64 text-sm whitespace-normal">{error}</div>}
                    </TableCell>
                    <TableCell className="text-right">
                      {event.status === "scheduled" && <NwConfirmButton texts="nw.admin.events.cancel" params={params} action={endNwEvent.bind(null, event.id, "cancel")} />}
                      {event.status === "running" && event.type === "investment" && (
                        <NwConfirmButton texts="nw.admin.events.stop" params={params} action={endNwEvent.bind(null, event.id, "stop")} />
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
