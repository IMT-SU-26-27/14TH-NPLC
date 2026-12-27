"use client";

import { ClockIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatMegabytes, formatScore, formatSeconds } from "@/lib/format";
import { INTL_LOCALE } from "@/lib/i18n/config";
import { submissionOutcome } from "@/lib/cp/outcome";
import { resultNotes } from "@/lib/cp/result-notes";
import { isJudgeFailure } from "@/lib/judge0/verdict";
import { useI18n } from "@/hooks/use-i18n";
import { CompilerOutput } from "@/features/cp/components/compiler-output";
import { FailedSample } from "@/features/cp/components/failed-sample";
import { ResultHeader } from "@/features/cp/components/result-header";
import { ScoreDelta } from "@/features/cp/components/score-delta";
import { TestResultsTable } from "@/features/cp/components/test-results-table";
import { VerdictBadge } from "@/features/cp/components/verdict-badge";
import type { SubmissionResultProps } from "@/types/cp";

// A judged Run or Submit: verdict and score change, totals, what it means, then every test.
export function SubmissionResult({ report, recent, limits, bestPoints }: SubmissionResultProps) {
  const { t, lang } = useI18n();
  const { outcome, language } = report;
  const limit = limits[language];
  const languageName = t(`cp.contest.code.languages.${language}`);
  const isRun = outcome.submissionId === null;
  const compileFailed = outcome.verdict === "compilation_error";
  const judgeFailed = isJudgeFailure(outcome.verdict);
  // The history holds the time the server received it; this browser's clock stands in until the page has refreshed.
  const sentAt = recent.find((s) => s.id === outcome.submissionId)?.created_at ?? report.sentAt;
  const notes = resultNotes(outcome, bestPoints, {
    seconds: (ms) => formatSeconds(ms, lang),
    score: (value) => formatScore(value, lang),
    timeLimit: `${languageName} ${new Intl.NumberFormat(INTL_LOCALE[lang]).format(limit.timeMs / 1000)}`,
    memoryLimit: `${languageName} ${Math.round(limit.memoryKb / 1024)}`,
    where: (kind, items) => t(`cp.contest.panel.where.${kind}`, { tests: new Intl.ListFormat(INTL_LOCALE[lang]).format(items) }),
  });
  const failedSamples = outcome.tests.filter((test) => test.isSample && test.verdict !== "accepted" && !isJudgeFailure(test.verdict));
  // The totals say something about code that works at least better than before; a crash or a time limit says it itself.
  const showTotals = !isRun && (outcome.verdict === "accepted" || (outcome.verdict === "wrong_answer" && outcome.score > 0));
  const notFaster = notes[0].key.endsWith("solvedNotFaster");
  const nothingChanged = isRun || notFaster;
  const mono = "text-foreground font-mono font-semibold tabular-nums";

  const note = (
    <p className={cn("text-sm", nothingChanged && "text-muted-foreground")}>{notes.map((n) => t(n.key, n.params)).join(" ")}</p>
  );
  const samples = failedSamples.map((test) => <FailedSample key={test.testCaseId} test={test} heading={failedSamples.length > 1} />);
  const table = <TestResultsTable tests={outcome.tests} timeLimitMs={limit.timeMs} />;

  return (
    <div className="space-y-3">
      <ResultHeader
        title={
          outcome.submissionNumber === null
            ? t("cp.contest.panel.runHeading")
            : t("cp.contest.panel.submitHeading", { number: outcome.submissionNumber })
        }
        sentAt={sentAt}
        language={language}
      >
        <VerdictBadge kind={isRun ? "run" : submissionOutcome(outcome.verdict, outcome.alreadySolved)} />
        <ScoreDelta score={isRun || judgeFailed ? null : outcome.score} />
      </ResultHeader>

      {!judgeFailed && (
        <div className="bg-card-muted flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-lg border px-3 py-2">
          <p className="font-medium">
            {compileFailed
              ? t(isRun ? "cp.contest.panel.compileFailed" : "cp.contest.panel.compileFailedNoTests")
              : t(isRun ? "cp.contest.panel.samplesPassed" : "cp.contest.panel.passed", { passed: outcome.passed, total: outcome.total })}
          </p>
          {showTotals && outcome.maxTimeMs !== null && outcome.maxMemoryKb !== null && (
            <p className="text-muted-foreground text-xs">
              {t("cp.contest.panel.runtime")}{" "}
              <span className={mono}>
                {formatSeconds(outcome.maxTimeMs, lang)} {t("cp.contest.units.seconds")}
              </span>
              {` · ${t("cp.contest.panel.memory")} `}
              <span className={mono}>
                {formatMegabytes(outcome.maxMemoryKb, lang)} {t("cp.contest.units.megabytes")}
              </span>
            </p>
          )}
        </div>
      )}

      {judgeFailed ? (
        note
      ) : compileFailed ? (
        <>
          {outcome.compileOutput && <CompilerOutput output={outcome.compileOutput} failed />}
          {note}
        </>
      ) : isRun && failedSamples.length > 0 ? (
        <>
          {table}
          {samples}
          {note}
          {outcome.compileOutput && <CompilerOutput output={outcome.compileOutput} failed={false} />}
        </>
      ) : (
        <>
          {samples}
          {note}
          {outcome.compileOutput && <CompilerOutput output={outcome.compileOutput} failed={false} />}
          {/* Every test passed again and nothing was replaced, so there is nothing to look up. */}
          {!notFaster && table}
        </>
      )}

      {report.afterEnd && !isRun && (
        <p className="text-muted-foreground flex items-center gap-1.5 text-xs">
          <ClockIcon aria-hidden className="size-3.5" />
          {t("cp.contest.panel.sentBeforeEnd")}
        </p>
      )}
    </div>
  );
}
