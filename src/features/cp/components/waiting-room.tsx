"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { CircleCheckIcon, ClockIcon, HistoryIcon, LogOutIcon, TimerIcon } from "lucide-react";
import { toast } from "sonner";
import { formatClock, formatCountdown, formatEventStart } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useCountdown } from "@/hooks/use-countdown";
import { useCpSessionRealtime } from "@/hooks/use-cp-session-realtime";
import { useI18n } from "@/hooks/use-i18n";
import { useServerClockOffset } from "@/hooks/use-server-clock-offset";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { WaitingFacts } from "@/features/cp/components/waiting-facts";
import type { WaitingRoomProps } from "@/types/cp";

// Moves the team into the contest the moment an admin presses start (Supabase Realtime on cp_sessions).
// Uses a full page load, not router.replace: the client router can reuse the cached
// "/cp → /cp/waiting" redirect from before the start and land the team back here.
export function WaitingRoom({
  competitionId,
  status,
  updatedAt,
  round,
  scheduledStartAt,
  endsAt,
  pausedAt,
  durationSeconds,
  teamName,
  memberCount,
  aside,
}: WaitingRoomProps) {
  const router = useRouter();
  const { t, href, lang } = useI18n();
  const offset = useServerClockOffset();
  const left = useCountdown(status === "scheduled" ? scheduledStartAt : null, offset);

  useCpSessionRealtime(competitionId, updatedAt, (next) => {
    if (next === "live") {
      toast.success(t(status === "paused" ? "cp.waiting.resumedToast" : "cp.waiting.startedToast"));
      window.location.replace(href("/cp"));
    } else if (next === "ended" && status === "ended") {
      // The finalists were announced (or hidden again): the proxy picks the results page or this one.
      window.location.replace(href("/cp"));
    } else {
      router.refresh();
    }
  });

  const roundLabel = t(`cp.contest.round.${round}`);
  const ended = status === "ended";
  const paused = status === "paused";
  const unscheduled = status === "scheduled" && !scheduledStartAt;
  const frozen = endsAt && pausedAt ? Math.max(0, Math.round((new Date(endsAt).getTime() - new Date(pausedAt).getTime()) / 1000)) : null;
  const Icon = ended ? CircleCheckIcon : unscheduled ? ClockIcon : TimerIcon;
  const titleClass = "font-heading text-2xl font-semibold tracking-tight";
  const leadClass = "text-muted-foreground max-w-md";
  const clockClass = "font-mono text-5xl font-semibold tabular-nums sm:text-[56px]";

  const main = (
    <Card>
      <CardContent className="flex flex-col items-center gap-3 py-4 text-center">
        <span aria-hidden className="bg-accent text-accent-foreground flex size-9 items-center justify-center rounded-lg">
          <Icon className="size-5" />
        </span>
        {ended ? (
          <>
            <Badge variant="secondary">
              <ClockIcon />
              {t("cp.waiting.endedBadge")}
            </Badge>
            <h1 className={titleClass}>{t("cp.waiting.endedTitle", { round: lang === "en" ? roundLabel.toLowerCase() : roundLabel })}</h1>
            <p className={leadClass}>{t("cp.waiting.endedLead")}</p>
          </>
        ) : paused ? (
          <>
            <Badge variant="secondary">
              <TimerIcon />
              {t("cp.waiting.pausedBadge")}
            </Badge>
            <h1 className={titleClass}>{t("cp.waiting.pausedTitle")}</h1>
            <p className="text-muted-foreground text-xs">{t("cp.contest.timer.leftPaused")}</p>
            <p className={`${clockClass} text-muted-foreground`}>{frozen === null ? "--:--:--" : formatClock(frozen)}</p>
            <p className={leadClass}>{t("cp.waiting.pausedLead")}</p>
          </>
        ) : scheduledStartAt ? (
          <>
            <h1 className="text-muted-foreground text-xs font-medium">{t("cp.waiting.startsIn", { round: lang === "en" ? roundLabel.toLowerCase() : roundLabel })}</h1>
            <p role="timer" className={clockClass}>
              {left === null ? "--:--:--" : formatCountdown(left, lang)}
            </p>
            <p className="font-medium">{formatEventStart(scheduledStartAt, lang)}</p>
            <p className={leadClass}>{t("cp.waiting.scheduledLead")}</p>
          </>
        ) : (
          <>
            <h1 className={titleClass}>{t("cp.waiting.unscheduledTitle")}</h1>
            <p className={leadClass}>{t("cp.waiting.unscheduledLead", { round: roundLabel.toLowerCase() })}</p>
          </>
        )}
        <WaitingFacts
          round={round}
          durationSeconds={durationSeconds}
          teamName={teamName}
          memberCount={memberCount}
        />
        {/* Admins preview this page without a team, so they have no history. */}
        {ended && memberCount !== null && (
          <Link
            href={href("/cp/result/submissions")}
            prefetch={false}
            className={cn(buttonVariants({ variant: "outline", size: "lg" }), "bg-card mt-1 h-11 w-full sm:h-9 sm:w-auto")}
          >
            <HistoryIcon />
            {t("cp.result.historyButton")}
          </Link>
        )}
      </CardContent>
    </Card>
  );

  // Nothing left to prepare once it has ended: one card in the middle.
  if (ended) return <div className="mx-auto w-full max-w-2xl">{main}</div>;

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_28.5rem]">
      <div className="space-y-4">
        {main}
        <Alert>
          <LogOutIcon />
          <AlertDescription>{t("cp.focus.recordedNote")}</AlertDescription>
        </Alert>
      </div>
      {aside}
    </div>
  );
}
