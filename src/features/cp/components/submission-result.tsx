"use client";

import { formatMegabytes, formatScore, formatSeconds, formatWibClock } from "@/lib/format";
import { INTL_LOCALE } from "@/lib/i18n/config";
import { submissionOutcome } from "@/lib/cp/outcome";
import { resultNotes } from "@/lib/cp/result-notes";
import { openVerdictGuide } from "@/lib/cp/verdict-guide";
import { isJudgeFailure } from "@/lib/judge0/verdict";
import { useI18n } from "@/hooks/use-i18n";
import { Button } from "@/components/ui/button";
import { CompilerOutput } from "@/features/cp/components/compiler-output";
import { FailedSample } from "@/features/cp/components/failed-sample";
import { ScoreDelta } from "@/features/cp/components/score-delta";
import { TestResultsTable } from "@/features/cp/components/test-results-table";
import { VerdictBadge } from "@/features/cp/components/verdict-badge";
import type { SubmissionResultProps } from "@/types/cp";

// A judged Run or Submit: verdict and score change, totals, what it means, then every test.
export function SubmissionResult({ report, recent, timeLimitsMs }: SubmissionResultProps) {
  const { t, lang } = useI18n();
  const { outcome, language } = report;
  const isRun = outcome.submissionId === null;
  const compileFailed = outcome.verdict === "compilation_error";
  // The history holds the time the server received it; this browser's clock stands in until the page has refreshed.
  const sentAt = recent.find((s) => s.id === outcome.submissionId)?.created_at ?? report.sentAt;
  const notes = resultNotes(outcome, timeLimitsMs[language], {
    seconds: (ms) => formatSeconds(ms, lang),
    score: (value) => formatScore(value, lang),
    list: (items) => new Intl.ListFormat(INTL_LOCALE[lang]).format(items),
  });
  const failedSamples = outcome.tests.filter((test) => test.isSample && test.verdict !== "accepted" && !isJudgeFailure(test.verdict));
  const mono = "text-foreground font-mono font-semibold tabular-nums";

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1.5">
        <div>
          <h3 className="font-heading font-semibold">
            {outcome.submissionNumber === null
              ? t("cp.contest.panel.runHeading")
              : t("cp.contest.panel.submitHeading", { number: outcome.submissionNumber })}
          </h3>
          <p className="text-muted-foreground font-mono text-xs">
            {t("cp.contest.panel.meta", { time: formatWibClock(sentAt, lang), language: t(`cp.contest.code.languages.${language}`) })}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <VerdictBadge kind={isRun ? "run" : submissionOutcome(outcome.verdict, outcome.alreadySolved)} />
          <ScoreDelta score={isRun || isJudgeFailure(outcome.verdict) ? null : outcome.score} />
        </div>
      </div>

      {!compileFailed && (
        <div className="bg-card-muted flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-lg border px-3 py-2">
          <p className="font-medium">
            {t(isRun ? "cp.contest.panel.samplesPassed" : "cp.contest.panel.passed", { passed: outcome.passed, total: outcome.total })}
          </p>
          {outcome.maxTimeMs !== null && outcome.maxMemoryKb !== null && (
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

      <p className="text-sm">
        {/* Some of these are also used as titles, so they come without a full stop. */}
        {notes.map((note) => t(note.key, note.params).replace(/([^.])$/, "$1.")).join(" ")}
        {outcome.verdict !== "accepted" && (
          <Button variant="link" className="ml-1.5 h-auto p-0" onClick={() => openVerdictGuide(outcome.verdict)}>
            {t("cp.viewGuide")}
          </Button>
        )}
      </p>

      {outcome.compileOutput && <CompilerOutput output={outcome.compileOutput} failed={compileFailed} />}
      {!compileFailed && <TestResultsTable tests={outcome.tests} />}
      {!compileFailed && failedSamples.map((test) => <FailedSample key={test.testCaseId} test={test} />)}
    </div>
  );
}
