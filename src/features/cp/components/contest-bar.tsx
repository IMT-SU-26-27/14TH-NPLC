import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { ListIcon, ListOrderedIcon, LockIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { contestBarStatus } from "@/lib/cp/contest-status";
import { localePath } from "@/lib/i18n/config";
import { getT } from "@/lib/i18n/get-dictionary";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { LanguageSwitcher } from "@/components/shared/language-switcher";
import { ContestStatusBadge } from "@/features/cp/components/contest-status-badge";
import { ContestTimer } from "@/features/cp/components/contest-timer";
import type { ContestBarProps } from "@/types/cp";

// Top bar of every contest screen (workspace, problem list, waiting room, leaderboard). It replaces the site header
// so the editor gets the full height. Phones get two rows: session and team with the time left, then status,
// the other contest page and the language.
export function ContestBar({ lang, context, view, round = "preliminary", disqualified = false }: ContestBarProps) {
  const t = getT(lang);
  const { session } = context;
  const status = contestBarStatus(session, disqualified);
  const roundLabel = t(`cp.contest.round.${round}`);
  // Participants lose the leaderboard in the last 15 minutes; the link says so before they open it.
  const closed = session.leaderboard_frozen_at !== null;

  // The device and tab screens ("locked") stand in for the contest pages, so they link to none of them.
  const showProblems = view !== "waiting" && view !== "locked";
  const showLeaderboard = showProblems || (view === "waiting" && session.status === "paused");
  const onProblems = view === "problems" || view === "problem";
  const onLeaderboard = view === "leaderboard";
  const navClass = (active: boolean) =>
    cn(buttonVariants({ variant: active ? "secondary" : "ghost" }), "max-md:h-11", active && "max-md:hidden");

  return (
    <header className="bg-card border-border flex flex-wrap items-center gap-x-3.5 gap-y-2 border-b px-3 py-2.5 md:h-16 md:flex-nowrap md:px-6 md:py-0">
      <span className="flex shrink-0 items-center gap-1.5 max-lg:hidden">
        <Image src="/shared/logo-star.webp" alt="" aria-hidden width={18} height={22} className="h-[22px] w-auto" />
        <Image src="/shared/logo-nplc-xiv.webp" alt="NPLC XIV" width={108} height={22} className="h-[22px] w-auto" />
      </span>
      <span aria-hidden className="bg-border h-7 w-px shrink-0 max-lg:hidden" />

      <div className="order-1 flex min-w-0 flex-1 flex-col md:order-none md:flex-initial">
        <span className="text-muted-foreground truncate text-xs font-medium">
          <span className="max-xl:hidden">{t("cp.contest.barTitle", { round: roundLabel })}</span>
          <span className="xl:hidden">{t("cp.contest.barTitleShort", { round: roundLabel })}</span>
        </span>
        {context.teamName && <span className="font-heading truncate text-base leading-5 font-semibold">{context.teamName}</span>}
      </div>

      <div className="order-4 shrink-0 md:order-none">
        <ContestStatusBadge status={status} />
      </div>

      {(showProblems || showLeaderboard) && (
        <nav aria-label={t("cp.contest.nav.label")} className="order-4 flex shrink-0 gap-1 md:order-none lg:ml-4">
          {showProblems && (
            <Link href={localePath(lang, "/cp")} aria-current={onProblems ? "page" : undefined} className={navClass(onProblems)}>
              <ListIcon />
              {t("cp.contest.nav.problems")}
            </Link>
          )}
          {showLeaderboard && (
            <Link
              href={localePath(lang, "/cp/leaderboard")}
              aria-current={onLeaderboard ? "page" : undefined}
              className={navClass(onLeaderboard)}
            >
              <ListOrderedIcon />
              <span className="max-xl:hidden">{t("cp.contest.nav.leaderboard")}</span>
              <span className="xl:hidden">{t("cp.contest.nav.leaderboardShort")}</span>
              {closed && (
                <Badge variant="secondary">
                  <LockIcon />
                  <span className="max-lg:sr-only">{t("cp.contest.nav.closed")}</span>
                </Badge>
              )}
            </Link>
          )}
        </nav>
      )}

      <span aria-hidden className="flex-1 max-md:hidden" />

      <div className="order-2 shrink-0 md:order-none border-border border-l pl-3">
        <ContestTimer
          competitionId={context.competitionId}
          status={session.status}
          scheduledStartAt={session.scheduled_start_at}
          endsAt={session.scheduled_end_at}
          pausedAt={session.paused_at}
        />
      </div>

      {/* Phones: everything after this starts the second row. */}
      <span aria-hidden className="order-3 basis-full md:hidden" />

      <div className="order-4 max-md:ml-auto md:order-none max-md:[&_button]:h-11 max-md:[&_button]:min-w-11">
        <Suspense fallback={null}>
          <LanguageSwitcher />
        </Suspense>
      </div>
    </header>
  );
}
