"use client";

import { CheckIcon, InfoIcon, XIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatMegabytes, formatSeconds } from "@/lib/format";
import { isJudgeFailure } from "@/lib/judge0/verdict";
import { useI18n } from "@/hooks/use-i18n";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { TestResultsTableProps } from "@/types/cp";

export function TestResultsTable({ tests }: TestResultsTableProps) {
  const { t, lang } = useI18n();
  const head = "text-muted-foreground h-7 px-3 text-xs max-md:h-auto max-md:px-2 max-md:py-1 max-md:whitespace-normal";
  const cell = "px-3 py-0.5 text-xs max-md:px-2";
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
            return (
              <TableRow key={test.testCaseId} className={cn(!passed && !unknown && "bg-destructive/10 hover:bg-destructive/15")}>
                <TableCell className={cn(cell, "text-muted-foreground")}>
                  <span className="inline-block min-w-10 font-mono max-md:min-w-8">#{test.ordinal}</span>
                  {t(test.isSample ? "cp.contest.panel.sample" : "cp.contest.panel.hidden")}
                </TableCell>
                <TableCell className={cn(cell, "font-medium whitespace-normal")}>
                  <span
                    className={cn(
                      "inline-flex items-center gap-1",
                      passed ? "text-success" : unknown ? "text-muted-foreground" : "text-destructive",
                    )}
                  >
                    {passed ? <CheckIcon className="size-3.5" /> : unknown ? <InfoIcon className="size-3.5" /> : <XIcon className="size-3.5" />}
                    {/* Other verdicts keep their name: the row is the only place that says which test hit which. */}
                    {passed
                      ? t("cp.contest.panel.testPassed")
                      : test.verdict === "wrong_answer"
                        ? t("cp.contest.panel.testFailed")
                        : t(`cp.verdict.${test.verdict}.title`)}
                  </span>
                </TableCell>
                <TableCell className={number}>{test.timeMs === null ? "–" : formatSeconds(test.timeMs, lang)}</TableCell>
                <TableCell className={number}>{test.memoryKb === null ? "–" : formatMegabytes(test.memoryKb, lang)}</TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
