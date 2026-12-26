"use client";

import { CheckIcon, InfoIcon, XIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatMegabytes, formatSeconds } from "@/lib/format";
import { isJudgeFailure } from "@/lib/judge0/verdict";
import { useI18n } from "@/hooks/use-i18n";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { submissionOutcome } from "@/lib/cp/outcome";
import type { CpOutcome, TestResultsTableProps } from "@/types/cp";

// Which failure it was, beside "Failed"; a wrong answer needs no code.
const CODE: Partial<Record<CpOutcome, string>> = { runtimeError: "RE", timeLimit: "TLE", memoryLimit: "MLE" };

export function TestResultsTable({ tests, timeLimitMs }: TestResultsTableProps) {
  const { t, lang } = useI18n();
  // From 768px: Status takes the free width, so the two numbers stay together on the right.
  const head = "text-muted-foreground h-4 px-1.5 text-xs first:pl-3 last:pr-3 md:nth-2:w-full max-md:first:pl-2 max-md:last:pr-2 max-md:h-auto max-md:px-2 max-md:py-1 max-md:whitespace-normal";
  const cell = "px-1.5 py-0 text-xs first:pl-3 md:first:pr-4.5 last:pr-3 max-md:px-2 max-md:py-0.5 max-md:first:pl-2 max-md:last:pr-2";
  const number = cn(cell, "text-right font-mono tabular-nums");
  return (
    <div className="overflow-hidden rounded-lg border">
      <Table>
        <TableHeader className="bg-card-muted">
          <TableRow>
            <TableHead className={head}>{t("cp.contest.panel.colTest")}</TableHead>
            <TableHead className={head}>{t("cp.contest.panel.colStatus")}</TableHead>
            <TableHead className={cn(head, "text-right")}>{t("cp.contest.panel.colRuntime")}</TableHead>
            <TableHead className={cn(head, "text-right")}>{t("cp.contest.panel.colMemory")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {tests.map((test) => {
            const passed = test.verdict === "accepted";
            const unknown = isJudgeFailure(test.verdict);
            const failure = CODE[submissionOutcome(test.verdict, false)];
            const tooSlow = test.verdict === "time_limit_exceeded";
            return (
              <TableRow key={test.testCaseId} className={cn(!passed && !unknown && "bg-destructive/10 hover:bg-destructive/15")}>
                <TableCell className={cn(cell, "text-muted-foreground")}>
                  <span className="inline-block min-w-12 font-mono max-md:min-w-8">#{test.ordinal}</span>
                  {t(test.isSample ? "cp.contest.panel.sample" : "cp.contest.panel.hidden")}
                </TableCell>
                <TableCell className={cn(cell, "font-medium whitespace-normal")}>
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 align-middle",
                      !unknown && "whitespace-nowrap",
                      passed ? "text-success" : unknown ? "text-muted-foreground" : "text-destructive",
                    )}
                  >
                    {passed ? <CheckIcon className="size-3.5" /> : unknown ? <InfoIcon className="size-3.5" /> : <XIcon className="size-3.5" />}
                    {passed
                      ? t("cp.contest.panel.testPassed")
                      : unknown
                        ? t(`cp.verdict.${test.verdict}.title`)
                        : t("cp.contest.panel.testFailed") + (failure ? ` · ${failure}` : "")}
                  </span>
                </TableCell>
                <TableCell className={number}>{tooSlow ? `>${formatSeconds(timeLimitMs, lang)}` : test.timeMs === null ? "–" : formatSeconds(test.timeMs, lang)}</TableCell>
                <TableCell className={number}>{test.memoryKb === null ? "–" : formatMegabytes(test.memoryKb, lang)}</TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
