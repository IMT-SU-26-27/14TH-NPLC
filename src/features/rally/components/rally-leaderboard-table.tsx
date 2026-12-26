"use client";

import { useRef, useState } from "react";
import { ClockIcon, SnowflakeIcon, TrophyIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatDateTime } from "@/lib/format";
import { RALLY_FINALIST_COUNT } from "@/lib/rally/ranking";
import { useI18n } from "@/hooks/use-i18n";
import { useRallyLeaderboardRealtime } from "@/hooks/use-rally-leaderboard-realtime";
import { useRallySessionRealtime } from "@/hooks/use-rally-session-realtime";
import { useRefreshAt } from "@/hooks/use-refresh-at";
import { useSpreadRefresh } from "@/hooks/use-spread-refresh";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { BlurredLeaderboard } from "@/components/shared/blurred-leaderboard";
import type { RallyLeaderboardTableProps } from "@/types/rally";

export function RallyLeaderboardTable({
  competitionId,
  initialRows,
  disqualifiedIds = [],
  viewer,
  autoFreezeAt,
  highlightRegistrationId,
  ...page
}: RallyLeaderboardTableProps) {
  const { t, lang } = useI18n();
  const { refresh, cancel } = useSpreadRefresh(viewer === "admin" ? 0 : undefined);
  // The last freeze or unfreeze this phone heard about. A page from the server can be older than that (it was being made
  // when the admin froze again), so it never opens a board that was heard closed; only the next message does.
  const [heard, setHeard] = useState<{ frozenAt: string | null; frozenAuto: boolean } | null>(null);
  const { frozenAt, frozenAuto } = heard?.frozenAt ? heard : page;

  const { rows: scores, changedId } = useRallyLeaderboardRealtime(competitionId, initialRows, viewer === "admin" || !frozenAt);
  // Filtered here, because Realtime sends an admin these teams' scores too.
  const rows = scores.filter((row) => !disqualifiedIds.includes(row.registration_id));

  // Frozen and unfrozen while a refresh loads: the screen still says open, but the answer on its way says frozen.
  const adminHeard = useRef(page.frozenAt);
  // A freeze or unfreeze changes which standings this viewer may read, so ask the server again. Participants closing the
  // board need nothing from the server: 150 phones hide it at once without a single request.
  useRallySessionRealtime(competitionId, (session) => {
    const now = session.leaderboard_frozen_at;
    if (viewer === "admin") {
      if (now !== frozenAt || now !== adminHeard.current) refresh();
      adminHeard.current = now;
      return;
    }
    setHeard({ frozenAt: now, frozenAuto: session.leaderboard_frozen_auto });
    if (now) cancel();
    else if (page.frozenAt) refresh();
  });

  // At the cut-off the server closes the participants' leaderboard; reload then to hide it.
  useRefreshAt(frozenAt ? null : autoFreezeAt, refresh);

  const notice = frozenAt ? (
    <Alert>
      <SnowflakeIcon />
      <AlertTitle>
        {t(viewer === "admin" ? "rally.leaderboard.frozenAdminTitle" : frozenAuto ? "rally.leaderboard.frozenAutoTitle" : "rally.leaderboard.frozenTitle")}
      </AlertTitle>
      <AlertDescription>
        {viewer === "participant" && frozenAuto
          ? t("rally.leaderboard.frozenAuto")
          : t(viewer === "admin" ? "rally.leaderboard.frozenAdmin" : "rally.leaderboard.frozen", { date: formatDateTime(frozenAt, lang) })}
      </AlertDescription>
    </Alert>
  ) : (
    viewer === "admin" &&
    autoFreezeAt && (
      <Alert>
        <ClockIcon />
        <AlertDescription>{t("rally.leaderboard.autoFreezeAdmin", { date: formatDateTime(autoFreezeAt, lang) })}</AlertDescription>
      </Alert>
    )
  );

  if (viewer === "participant" && frozenAt) {
    return (
      <div className="space-y-4">
        {notice}
        <BlurredLeaderboard headers={["#", t("rally.results.team"), t("rally.leaderboard.totalPoints"), t("rally.leaderboard.postsFinished")]} />
      </div>
    );
  }

  if (rows.length === 0) {
    return (
      <div className="space-y-4">
        {notice}
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <TrophyIcon />
            </EmptyMedia>
            <EmptyTitle>{t("rally.leaderboard.empty")}</EmptyTitle>
          </EmptyHeader>
        </Empty>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {notice}
      <div className="bg-card overflow-hidden rounded-xl border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-12">#</TableHead>
              <TableHead>{t("rally.results.team")}</TableHead>
              <TableHead className="max-sm:hidden">{t("register.school")}</TableHead>
              <TableHead className="text-right">{t("rally.leaderboard.totalPoints")}</TableHead>
              <TableHead className="text-right">{t("rally.leaderboard.postsFinished")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row, i) => (
              <TableRow
                key={row.registration_id}
                data-state={row.registration_id === highlightRegistrationId ? "selected" : undefined}
                className={cn(row.registration_id === changedId && "animate-in fade-in-0 duration-700")}
              >
                <TableCell className="font-medium tabular-nums">{i + 1}</TableCell>
                <TableCell className="font-medium wrap-anywhere whitespace-normal">
                  {row.team_name}
                  {row.registration_id === highlightRegistrationId && (
                    <Badge variant="outline" className="ml-2">
                      {t("rally.leaderboard.yourTeam")}
                    </Badge>
                  )}
                  {viewer === "admin" && i < RALLY_FINALIST_COUNT && row.posts_finished > 0 && (
                    <Badge className="bg-highlight text-highlight-foreground ml-2">{t("rally.leaderboard.finalist")}</Badge>
                  )}
                  {row.school && <span className="text-muted-foreground block text-xs font-normal sm:hidden">{row.school}</span>}
                </TableCell>
                <TableCell className="whitespace-normal max-sm:hidden">{row.school ?? "—"}</TableCell>
                <TableCell className="text-right font-semibold tabular-nums">{row.total_points}</TableCell>
                <TableCell className="text-right tabular-nums">{row.posts_finished}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
