"use client";

import { cn } from "@/lib/utils";
import { formatWibClock } from "@/lib/format";
import { useElapsedSeconds } from "@/hooks/use-elapsed-seconds";
import { useI18n } from "@/hooks/use-i18n";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableRow } from "@/components/ui/table";
import { VerdictBadge } from "@/features/cp/components/verdict-badge";
import type { JudgingProgressProps } from "@/types/cp";

const ROWS = [0, 1, 2, 3];
const COLUMNS = ["w-6", "w-14", "w-16", "ml-auto w-10", "ml-auto w-10"];

// While a Run or Submit is judged: how long it has taken so far, above the outline of the test table to come.
export function JudgingProgress({ request }: JudgingProgressProps) {
  const { t, lang } = useI18n();
  const elapsed = useElapsedSeconds(request.sentAt);
  const clock = [Math.floor(elapsed / 60), elapsed % 60].map((v) => String(v).padStart(2, "0")).join(":");
  const isRun = request.kind === "run";

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1.5">
        <div>
          <h3 className="font-heading font-semibold">
            {isRun ? t("cp.contest.panel.runHeading") : t("cp.contest.panel.submitHeading", { number: request.number })}
          </h3>
          <p className="text-muted-foreground font-mono text-xs">
            {t("cp.contest.panel.meta", {
              time: formatWibClock(new Date(request.sentAt).toISOString(), lang),
              language: t(`cp.contest.code.languages.${request.language}`),
            })}
          </p>
        </div>
        <VerdictBadge kind={isRun ? "run" : "judging"} />
      </div>
      <div className="bg-accent flex items-center gap-4 rounded-lg border px-3.5 py-3">
        {/* Out of the live region: a screen reader would read every second. */}
        <span aria-hidden className="font-mono text-2xl font-semibold tabular-nums">
          {clock}
        </span>
        <div className="min-w-0">
          <p className="font-medium">{t(isRun ? "cp.contest.panel.runningTitle" : "cp.contest.panel.judgingTitle")}</p>
          <p className="text-muted-foreground text-xs">{t("cp.contest.panel.judgingLead")}</p>
        </div>
      </div>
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
    </div>
  );
}
