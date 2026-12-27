"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ClockIcon, LockIcon, SnowflakeIcon, TrophyIcon } from "lucide-react";
import { formatDateTime } from "@/lib/format";
import { useCpSessionRealtime } from "@/hooks/use-cp-session-realtime";
import { useI18n } from "@/hooks/use-i18n";
import { useLeaderboardRealtime } from "@/hooks/use-leaderboard-realtime";
import { useRefreshAt } from "@/hooks/use-refresh-at";
import { useSpreadRefresh } from "@/hooks/use-spread-refresh";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { BlurredLeaderboard } from "@/components/shared/blurred-leaderboard";
import { TablePagination } from "@/components/shared/table-pagination";
import { LeaderboardGrid } from "@/features/cp/components/leaderboard-grid";
import { LeaderboardLegend } from "@/features/cp/components/leaderboard-legend";
import { LeaderboardList } from "@/features/cp/components/leaderboard-list";
import { LeaderboardOwnPosition } from "@/features/cp/components/leaderboard-own-position";
import type { LeaderboardTableProps } from "@/types/cp";

const PAGE_SIZE = 10;

// Screen 5 and the admin's leaderboard card: live standings, or for participants a blurred placeholder while closed.
export function LeaderboardTable({
  initialRows,
  problems,
  competitionId,
  highlightRegistrationId,
  viewer,
  updatedAt,
  frozenAt,
  frozenAuto,
  autoFreezeAt,
  cutoffAfter = null,
  afterContest = false,
}: LeaderboardTableProps) {
  const { t, lang, href } = useI18n();
  const router = useRouter();
  const spread = useSpreadRefresh();
  const refresh = viewer === "admin" ? router.refresh : spread.refresh;
  const participantFrozen = viewer === "participant" && !!frozenAt;
  const { rows, changedId } = useLeaderboardRealtime(competitionId, initialRows, !participantFrozen);

  // Start on the page that holds the viewer's own team.
  const [page, setPage] = useState(() => {
    const own = initialRows.findIndex((r) => r.registration_id === highlightRegistrationId);
    return own < 0 ? 1 : Math.floor(own / PAGE_SIZE) + 1;
  });

  // Freeze, unfreeze or the end of the contest: reload the standings from the server.
  // Participants leave once the contest ends: the final standings have their own page, open after the announcement.
  useCpSessionRealtime(competitionId, updatedAt, (status) => {
    if (viewer === "participant" && status === "ended" && !afterContest) window.location.replace(href("/cp/waiting"));
    else refresh();
  });

  // At the cut-off the server closes the participants' leaderboard; reload then to hide it.
  useRefreshAt(frozenAt ? null : autoFreezeAt, refresh);

  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const current = Math.min(page, pageCount);
  const start = (current - 1) * PAGE_SIZE;
  const visible = rows.slice(start, start + PAGE_SIZE);

  const ownIndex = rows.findIndex((r) => r.registration_id === highlightRegistrationId);
  const own = ownIndex < 0 ? null : rows[ownIndex];

  // Participants read the 15-minute text only for the automatic close; an admin can also close it earlier by hand.
  const closedAuto = viewer === "participant" && frozenAuto;
  const notice = frozenAt ? (
    <Alert>
      {viewer === "admin" ? <SnowflakeIcon /> : <LockIcon />}
      <AlertTitle>{t(viewer === "admin" ? "cp.frozenAdminTitle" : closedAuto ? "cp.contest.board.closedTitle" : "cp.frozenTitle")}</AlertTitle>
      <AlertDescription>
        {closedAuto
          ? t("cp.contest.board.closedLead")
          : t(viewer === "admin" ? "cp.frozenAdmin" : "cp.frozen", { date: formatDateTime(frozenAt, lang) })}
      </AlertDescription>
    </Alert>
  ) : (
    viewer === "admin" &&
    autoFreezeAt && (
      <Alert>
        <ClockIcon />
        <AlertDescription>{t("cp.autoFreezeAdmin", { date: formatDateTime(autoFreezeAt, lang) })}</AlertDescription>
      </Alert>
    )
  );

  if (participantFrozen) {
    return (
      <div className="space-y-4">
        {notice}
        <BlurredLeaderboard
          headers={[
            t("cp.contest.board.colRank"),
            t("cp.contest.board.colTeam"),
            t("cp.contest.board.colScore"),
            t("cp.contest.board.colRuntime"),
            t("cp.contest.board.colMemory"),
          ]}
        />
      </div>
    );
  }

  if (rows.length === 0) {
    return (
      <div className="space-y-4">
        {notice}
        <Empty className="bg-card border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <TrophyIcon />
            </EmptyMedia>
            <EmptyTitle>{t("cp.contest.board.empty")}</EmptyTitle>
          </EmptyHeader>
        </Empty>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {notice}
      <LeaderboardGrid
        rows={visible}
        start={start}
        problems={problems}
        highlightRegistrationId={highlightRegistrationId}
        changedId={changedId}
        cutoffAfter={cutoffAfter}
        className="max-md:hidden"
      />
      <LeaderboardList
        rows={visible}
        start={start}
        problems={problems}
        highlightRegistrationId={highlightRegistrationId}
        cutoffAfter={cutoffAfter}
        className="md:hidden"
      />
      <TablePagination
        page={current}
        pageCount={pageCount}
        hrefFor={(p) => `?page=${p}`}
        onSelect={setPage}
        summary={t("cp.leaderboardSummary", { count: rows.length, page: current, pages: pageCount })}
        previousLabel={t("common.previous")}
        nextLabel={t("common.next")}
      />
      <div className="space-y-2">
        <LeaderboardLegend />
        <p className="text-muted-foreground text-xs">{t("cp.contest.board.footnote")}</p>
      </div>
      {own && (
        <LeaderboardOwnPosition rank={ownIndex + 1} teamName={own.team_name} score={Number(own.total_points)} className="md:hidden" />
      )}
    </div>
  );
}
