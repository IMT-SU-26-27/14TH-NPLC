import { LockIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatMegabytes, formatSeconds, formatSignedScore } from "@/lib/format";
import { getT } from "@/lib/i18n/get-dictionary";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import type { TeamStandingSummaryProps } from "@/types/cp";

// The team's score, totals and rank above the problem list. While the leaderboard is closed the totals are those at
// the moment it closed (getTeamStanding), so each figure says so, and the rank is not shown.
export function TeamStandingSummary({ standing, lang }: TeamStandingSummaryProps) {
  const t = getT(lang);
  const atClose = standing.frozen ? t("cp.contest.list.atClose") : null;
  const figure = "font-mono text-2xl font-semibold tabular-nums";
  const unit = "text-muted-foreground text-sm font-normal";

  const items = [
    {
      label: t("cp.contest.list.score"),
      value: (
        <span className={cn(figure, standing.score < 0 && "text-destructive")}>{formatSignedScore(standing.score, lang)}</span>
      ),
      hint: atClose,
    },
    {
      label: t("cp.contest.list.totalRuntime"),
      value: (
        <span className={figure}>
          {formatSeconds(standing.totalRuntimeMs, lang)} <span className={unit}>{t("cp.contest.units.seconds")}</span>
        </span>
      ),
      hint: atClose,
    },
    {
      label: t("cp.contest.list.totalMemory"),
      value: (
        <span className={figure}>
          {formatMegabytes(standing.totalMemoryKb, lang)} <span className={unit}>{t("cp.contest.units.megabytes")}</span>
        </span>
      ),
      hint: atClose,
    },
    {
      label: t("cp.contest.list.rank"),
      value: standing.frozen ? (
        <Badge variant="secondary">
          <LockIcon />
          {t("cp.contest.list.closed")}
        </Badge>
      ) : (
        <span className={figure}>{standing.rank ?? "–"}</span>
      ),
      hint: standing.rank !== null && standing.teamCount !== null ? t("cp.contest.list.ofTeams", { count: standing.teamCount }) : null,
    },
  ];

  return (
    <Card className="py-0">
      <CardContent className="px-0">
        <dl className="bg-border grid grid-cols-2 gap-px lg:grid-cols-4">
          {items.map((item) => (
            <div key={item.label} className="bg-card flex flex-col gap-1 p-4">
              <dt className="text-muted-foreground text-xs font-medium">{item.label}</dt>
              <dd className="flex min-h-8 items-center">{item.value}</dd>
              {item.hint && <dd className="text-muted-foreground text-xs">{item.hint}</dd>}
            </div>
          ))}
        </dl>
      </CardContent>
    </Card>
  );
}
