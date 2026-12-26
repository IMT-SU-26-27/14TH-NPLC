"use client";

import { useI18n } from "@/hooks/use-i18n";
import { useNwRoundClock } from "@/hooks/use-nw-round-clock";
import { formatClock } from "@/lib/format";
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { NwRoundStatusBadge } from "@/features/nusantara-war/components/nw-round-status-badge";
import { NwRoundStepButton } from "@/features/nusantara-war/components/nw-round-step-button";
import type { NwRoundClockProps, NwRoundControlProps } from "@/types/nusantara-war";

function LiveRound({ round, serverNow }: NwRoundClockProps) {
  const { t } = useI18n();
  const left = useNwRoundClock(round, serverNow);
  // The database turns a running round into time_up lazily; converting settles it first, so 0 left is enough.
  const timeUp = round.status === "time_up" || left === 0;

  return (
    <>
      <CardContent className="space-y-1">
        <p className="font-mono text-5xl font-medium tabular-nums" role="timer" aria-label={t("nw.admin.round.left")}>
          {left === null ? "--:--:--" : formatClock(left)}
        </p>
        <p className="text-muted-foreground text-sm">
          {timeUp ? t("nw.admin.round.timeUpHint") : t("nw.admin.round.multiplier", { value: round.value_multiplier })}
        </p>
      </CardContent>
      <CardFooter className="mt-auto flex flex-wrap gap-2">
        {timeUp ? (
          <NwRoundStepButton step="convert" round={round.number} />
        ) : (
          // Both stay in place: one button that swaps would resume under a second admin who also pressed pause.
          <>
            <NwRoundStepButton step="pause" variant="outline" disabled={round.status === "paused"} />
            <NwRoundStepButton step="resume" disabled={round.status !== "paused"} />
          </>
        )}
      </CardFooter>
    </>
  );
}

export function NwRoundControl({ rounds, currentRound, serverNow }: NwRoundControlProps) {
  const { t } = useI18n();
  const current = rounds.find((r) => r.number === currentRound && r.status !== "converted");
  const next = rounds.find((r) => r.status === "pending");

  return (
    <Card>
      <CardHeader>
        <CardTitle>{current ? t("nw.admin.round.title", { round: current.number, total: rounds.length }) : t("nw.admin.round.idleTitle")}</CardTitle>
        <CardDescription>{t("nw.admin.round.lead")}</CardDescription>
        {current && (
          <CardAction>
            <NwRoundStatusBadge status={current.status} />
          </CardAction>
        )}
      </CardHeader>
      {current ? (
        <LiveRound round={current} serverNow={serverNow} />
      ) : (
        <>
          <CardContent>
            <p className="text-muted-foreground text-sm">
              {next ? t("nw.admin.round.nextHint", { round: next.number, minutes: next.duration_sec / 60 }) : t("nw.admin.round.finished")}
            </p>
          </CardContent>
          {next && (
            <CardFooter className="mt-auto">
              <NwRoundStepButton step="start" round={next.number} />
            </CardFooter>
          )}
        </>
      )}
    </Card>
  );
}
