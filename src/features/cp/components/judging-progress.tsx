"use client";

import { cn } from "@/lib/utils";
import { useElapsedSeconds } from "@/hooks/use-elapsed-seconds";
import { useI18n } from "@/hooks/use-i18n";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableRow } from "@/components/ui/table";
import { ResultHeader } from "@/features/cp/components/result-header";
import { VerdictBadge } from "@/features/cp/components/verdict-badge";
import type { JudgingProgressProps } from "@/types/cp";

const ROWS = [0, 1, 2, 3];
const COLUMNS = ["w-6", "w-14", "w-16", "ml-auto w-10", "ml-auto w-10"];

// While a Run or Submit is judged: how long it has taken so far, above the outline of the test table to come. closed:
// the contest ended meanwhile, so it says that this one still counts.
export function JudgingProgress({ request, closed }: JudgingProgressProps) {
  const { t } = useI18n();
  const elapsed = useElapsedSeconds(request.sentAt);
  const clock = [Math.floor(elapsed / 60), elapsed % 60].map((v) => String(v).padStart(2, "0")).join(":");
  const isRun = request.kind === "run";
  const stillCounts = closed && !isRun;

  return (
    <div className="space-y-3">
      <ResultHeader
        title={isRun ? t("cp.contest.panel.runHeading") : t("cp.contest.panel.submitHeading", { number: request.number })}
        sentAt={new Date(request.sentAt).toISOString()}
        language={request.language}
      >
        <VerdictBadge kind={isRun ? "run" : "judging"} />
      </ResultHeader>
      <div className="bg-accent flex items-center gap-4 rounded-lg border px-3.5 py-3">
        {/* Out of the live region: a screen reader would read every second. */}
        <span aria-hidden className="font-mono text-2xl font-semibold tabular-nums">
          {clock}
        </span>
        <div className="min-w-0">
          <p className="font-medium">
            {t(isRun ? "cp.contest.panel.runningTitle" : stillCounts ? "cp.contest.panel.stillJudgingTitle" : "cp.contest.panel.judgingTitle")}
          </p>
          <p className="text-muted-foreground text-xs">{t(stillCounts ? "cp.contest.panel.stillJudgingLead" : "cp.contest.panel.judgingLead")}</p>
        </div>
      </div>
      {!closed && (
        <div aria-hidden className="overflow-hidden rounded-lg border">
          <Table>
            <TableBody>
              {ROWS.map((row) => (
                <TableRow key={row}>
                  {COLUMNS.map((width, i) => (
                    <TableCell key={i} className={cn("px-3 py-1.5", i === 2 && "max-md:hidden")}>
                      <Skeleton className={`h-3 rounded-full ${width}`} />
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
