"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { LockIcon, TrophyIcon } from "lucide-react";
import { contestBarStatus } from "@/lib/cp/contest-status";
import { useCpSessionRealtime } from "@/hooks/use-cp-session-realtime";
import { useI18n } from "@/hooks/use-i18n";
import { useLeaderboardRealtime } from "@/hooks/use-leaderboard-realtime";
import { useRefreshAt } from "@/hooks/use-refresh-at";
import { useRotatingPage } from "@/hooks/use-rotating-page";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { BlurredLeaderboard } from "@/components/shared/blurred-leaderboard";
import { ContestStatusBadge } from "@/features/cp/components/contest-status-badge";
import { ContestTimer } from "@/features/cp/components/contest-timer";
import { LeaderboardGrid } from "@/features/cp/components/leaderboard-grid";
import { LeaderboardLegend } from "@/features/cp/components/leaderboard-legend";
import type { ContestDisplayProps } from "@/types/cp";

// As many 52px rows as fit under the header at 1920x1080. The final has 15 teams; the preliminary has more, so the
// screen takes turns showing 15 at a time.
const TEAMS_SHOWN = 15;

// The standings on the hall's 1920x1080 screen. Covers the admin pages (header and navigation) completely.
export function ContestDisplay({ context, rows: initialRows, problems, disqualifiedIds }: ContestDisplayProps) {
  const { t } = useI18n();
  const router = useRouter();
  const { competitionId, session, autoFreezeAt } = context;
  const closed = session.leaderboard_frozen_at !== null;
  const { rows: allRows, changedId } = useLeaderboardRealtime(competitionId, initialRows, !closed);
  const rows = allRows.filter((row) => !disqualifiedIds.includes(row.registration_id));

  // Any session change (start, pause, close, reopen, end) reloads the standings and the timer from the server.
  useCpSessionRealtime(competitionId, session.updated_at, router.refresh);
  useRefreshAt(closed ? null : autoFreezeAt, router.refresh);

  const pageCount = Math.ceil(rows.length / TEAMS_SHOWN);
  const page = useRotatingPage(pageCount);
  const start = (page - 1) * TEAMS_SHOWN;

  return (
    <div className="bg-background fixed inset-0 z-50 flex flex-col overflow-auto">
      <header className="bg-card flex h-[120px] shrink-0 items-center gap-8 border-b px-12">
        <span className="flex shrink-0 items-center gap-3">
          <Image src="/shared/logo-star.webp" alt="" aria-hidden width={36} height={44} className="h-11 w-auto" />
          <Image src="/shared/logo-nplc-xiv.webp" alt="NPLC XIV" width={216} height={44} className="h-11 w-auto" />
        </span>
        <span aria-hidden className="bg-border h-16 w-px shrink-0" />
        <div className="min-w-0">
          <p className="text-muted-foreground text-lg font-medium">
            {t("cp.contest.barTitle", { round: t(`cp.contest.round.${session.round}`) })}
          </p>
          <h1 className="font-heading truncate text-4xl font-semibold tracking-tight">{t("cp.contest.board.title")}</h1>
        </div>
        <div className="origin-left scale-150">
          <ContestStatusBadge status={contestBarStatus(session, false)} />
        </div>
        <span aria-hidden className="flex-1" />
        <ContestTimer
          competitionId={competitionId}
          status={session.status}
          scheduledStartAt={session.scheduled_start_at}
          endsAt={session.scheduled_end_at}
          pausedAt={session.paused_at}
          size="lg"
        />
      </header>

      <main className="flex flex-1 flex-col gap-3 px-12 py-3">
        {closed ? (
          <>
            <Alert className="p-6 text-2xl [&>svg]:size-7!">
              <LockIcon />
              <AlertTitle>{t(session.leaderboard_frozen_auto ? "cp.contest.board.frozenBig" : "cp.frozenTitle")}</AlertTitle>
            </Alert>
            <div className="[&_[data-slot=table]]:text-xl [&_[data-slot=table-row]]:h-[52px]">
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
          </>
        ) : rows.length === 0 ? (
          <Empty className="bg-card border">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <TrophyIcon />
              </EmptyMedia>
              <EmptyTitle className="text-2xl">{t("cp.contest.board.empty")}</EmptyTitle>
            </EmptyHeader>
          </Empty>
        ) : (
          <>
            <LeaderboardGrid
              rows={rows.slice(start, start + TEAMS_SHOWN)}
              start={start}
              problems={problems}
              highlightRegistrationId={null}
              changedId={changedId}
              size="lg"
              className="shrink-0"
            />
            <div className="flex items-center justify-between gap-8">
              <LeaderboardLegend size="lg" />
              {pageCount > 1 && (
                <p className="text-lg font-medium tabular-nums">
                  {t("cp.leaderboardSummary", { count: rows.length, page, pages: pageCount })}
                </p>
              )}
            </div>
          </>
        )}
      </main>
    </div>
  );
}
