"use client";

import { HistoryIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatMegabytes, formatSeconds, formatWibClock } from "@/lib/format";
import { submissionOutcome } from "@/lib/cp/outcome";
import { isJudgeFailure } from "@/lib/judge0/verdict";
import { useI18n } from "@/hooks/use-i18n";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ScoreDelta } from "@/features/cp/components/score-delta";
import { VerdictBadge } from "@/features/cp/components/verdict-badge";
import type { SubmissionHistoryProps } from "@/types/cp";

// The team's latest submissions on this problem, newest first.
export function SubmissionHistory({ recent }: SubmissionHistoryProps) {
  const { t, lang } = useI18n();

  if (recent.length === 0) {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <HistoryIcon />
          </EmptyMedia>
          <EmptyTitle>{t("cp.noSubmissions")}</EmptyTitle>
          <EmptyDescription>{t("cp.contest.panel.historyNote")}</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  const head = "h-8 px-2 text-xs";
  const cell = "px-2 py-1.5 text-xs";
  const number = cn(cell, "text-right font-mono tabular-nums");
  return (
    <div className="space-y-2">
      <Table aria-label={t("cp.contest.panel.historyTitle")}>
        <TableHeader>
          <TableRow>
            <TableHead className={head}>{t("cp.contest.panel.historyNumber")}</TableHead>
            <TableHead className={head}>{t("cp.contest.panel.historyTime")}</TableHead>
            <TableHead className={head}>{t("cp.contest.panel.historyLanguage")}</TableHead>
            <TableHead className={head}>{t("cp.contest.panel.historyVerdict")}</TableHead>
            <TableHead className={cn(head, "text-right")}>{t("cp.contest.panel.historyPassed")}</TableHead>
            <TableHead className={cn(head, "text-right")}>{t("cp.contest.panel.historyScore")}</TableHead>
            <TableHead className={cn(head, "text-right")}>{t("cp.contest.panel.historyRuntime")}</TableHead>
            <TableHead className={cn(head, "text-right")}>{t("cp.contest.panel.historyMemory")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {recent.map((s) => (
            <TableRow key={s.id}>
              <TableCell className={cn(cell, "font-mono")}>#{s.number}</TableCell>
              <TableCell className={cn(cell, "font-mono")}>{formatWibClock(s.created_at, lang)}</TableCell>
              <TableCell className={cell}>{t(`cp.contest.code.languages.${s.language}`)}</TableCell>
              <TableCell className={cell}>
                <VerdictBadge kind={submissionOutcome(s.verdict, s.already_solved)} />
              </TableCell>
              <TableCell className={number}>
                {s.passed}/{s.total}
              </TableCell>
              <TableCell className={number}>
                <ScoreDelta score={isJudgeFailure(s.verdict) ? null : Number(s.score)} />
              </TableCell>
              <TableCell className={number}>{s.max_time_ms === null ? "–" : formatSeconds(s.max_time_ms, lang)}</TableCell>
              <TableCell className={number}>{s.max_memory_kb === null ? "–" : formatMegabytes(s.max_memory_kb, lang)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <p className="text-muted-foreground text-xs">{t("cp.contest.panel.historyNote")}</p>
    </div>
  );
}
