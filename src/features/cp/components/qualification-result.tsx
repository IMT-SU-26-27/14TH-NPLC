import Link from "next/link";
import { CircleCheckIcon, HistoryIcon, InfoIcon, ListOrderedIcon } from "lucide-react";
import { GUIDEBOOK_URL } from "@/lib/event-info";
import { formatScore, formatSeconds } from "@/lib/format";
import { localePath } from "@/lib/i18n/config";
import { getT } from "@/lib/i18n/get-dictionary";
import { cn } from "@/lib/utils";
import { CP_FINALIST_COUNT } from "@/lib/validations/cp";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { QualificationResultProps } from "@/types/cp";

const INVITATION = ["technicalMeeting", "final", "venue", "format", "dressCode"] as const;

// Screen 6, made the final (the invitation) or not (the team's preliminary summary).
export function QualificationResult({ lang, teamName, qualified, standing, showStandings }: QualificationResultProps) {
  const t = getT(lang);
  const rows = qualified
    ? INVITATION.map((key) => ({
        label: t(`cp.result.invitation.${key}.label`),
        value: t(`cp.result.invitation.${key}.value`),
        note: key === "technicalMeeting" ? t("cp.result.invitation.technicalMeeting.note") : null,
      }))
    : standing
      ? [
          { label: t("cp.result.summary.solved"), value: t("cp.result.summary.solvedValue", { solved: standing.solved, total: standing.problemCount }), note: null },
          { label: t("cp.result.summary.score"), value: formatScore(standing.score, lang), note: null },
          { label: t("cp.result.summary.runtime"), value: t("cp.result.summary.runtimeValue", { time: formatSeconds(standing.totalRuntimeMs, lang) }), note: null },
        ]
      : [];

  // The committee may pick other teams than the first 15, so the cut-off is only said when it agrees with this team.
  const cutOff = standing && (qualified ? standing.rank <= CP_FINALIST_COUNT : standing.rank > CP_FINALIST_COUNT);
  const rankLine = standing && [
    t(standing.teamCount === null ? "cp.result.rank" : "cp.result.rankOfTeams", {
      rank: standing.rank,
      teams: standing.teamCount ?? 0,
      score: formatScore(standing.score, lang),
    }),
    cutOff ? t(qualified ? "cp.result.qualifiedCutOff" : "cp.result.notQualifiedCutOff", { count: CP_FINALIST_COUNT }) : null,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="space-y-6">
      <div className="space-y-1.5">
        <Badge variant={qualified ? "default" : "secondary"} className={qualified ? "bg-success text-success-foreground" : undefined}>
          {qualified && <CircleCheckIcon />}
          {qualified ? t("cp.result.qualifiedBadge") : t("cp.result.notQualifiedBadge")}
        </Badge>
        <h1 className="font-heading text-2xl font-semibold tracking-tight text-balance">
          {t(qualified ? "cp.result.qualifiedTitle" : "cp.result.notQualifiedTitle", { team: teamName })}
        </h1>
        {rankLine && <p className="text-muted-foreground text-sm">{rankLine}</p>}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>
            <h2>{t(qualified ? "cp.result.invitation.title" : "cp.result.summary.title")}</h2>
          </CardTitle>
          {!qualified && <CardDescription>{t("cp.result.summary.lead")}</CardDescription>}
        </CardHeader>
        {rows.length > 0 && (
          <CardContent>
            <dl className="divide-border divide-y">
              {rows.map((row) => (
                <div key={row.label} className="grid gap-x-4 py-3 first:pt-0 last:pb-0 sm:grid-cols-[12rem_1fr]">
                  <dt className="text-muted-foreground">{row.label}</dt>
                  <dd className="tabular-nums">
                    {row.value}
                    {row.note && <span className="text-muted-foreground block">{row.note}</span>}
                  </dd>
                </div>
              ))}
            </dl>
          </CardContent>
        )}
      </Card>

      {qualified && (
        <Alert>
          <InfoIcon />
          <AlertTitle>{t("cp.result.remember.title")}</AlertTitle>
          <AlertDescription>{t("cp.result.remember.body")}</AlertDescription>
        </Alert>
      )}

      <div className="flex flex-col gap-2 sm:flex-row">
        {qualified && GUIDEBOOK_URL && (
          <a href={GUIDEBOOK_URL} target="_blank" rel="noopener noreferrer" className={cn(buttonVariants({ size: "lg" }), "h-11 sm:h-9")}>
            {t("cp.result.readGuidebook")}
          </a>
        )}
        {showStandings && (
          <Link
            href={localePath(lang, "/cp/result/leaderboard")}
            prefetch={false}
            className={cn(buttonVariants({ variant: "outline", size: "lg" }), "bg-card h-11 sm:h-9")}
          >
            <ListOrderedIcon />
            {t("cp.result.standingsButton")}
          </Link>
        )}
        {!qualified && (
          <Link
            href={localePath(lang, "/cp/result/submissions")}
            prefetch={false}
            className={cn(buttonVariants({ variant: "ghost", size: "lg" }), "h-11 sm:h-9")}
          >
            <HistoryIcon />
            {t("cp.result.historyButton")}
          </Link>
        )}
      </div>
    </div>
  );
}
