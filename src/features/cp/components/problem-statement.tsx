import { getT } from "@/lib/i18n/get-dictionary";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Markdown } from "@/components/shared/markdown";
import { DifficultyBadge } from "@/features/cp/components/difficulty-badge";
import { ProblemProgress } from "@/features/cp/components/problem-progress";
import { SampleValue } from "@/features/cp/components/sample-value";
import { INTL_LOCALE } from "@/lib/i18n/config";
import { CP_LANGUAGE_ORDER, languageMemoryLimitKb, languageTimeLimitMs } from "@/lib/cp/time-limit";
import type { ProblemStatementProps } from "@/types/cp";
import { formatConstraintsForDisplay } from "@/lib/cp/format-constraints";
import { problemText, problemTitle } from "@/lib/cp/problem-text";

function formatMemory(kb: number): string {
  return kb >= 1024 ? `${Math.round(kb / 1024)} MB` : `${kb} KB`;
}

// The problem as participants read it. Beside the editor the card fills its panel: the title stays, the text scrolls.
export function ProblemStatement({ problem, lang, letter, progress }: ProblemStatementProps) {
  const t = getT(lang);
  const text = problemText(problem, lang);
  const seconds = new Intl.NumberFormat(INTL_LOCALE[lang], { maximumFractionDigits: 2 });
  const language = (value: string) => t(`cp.contest.code.languages.${value}`);
  const memories = CP_LANGUAGE_ORDER.map((value) => languageMemoryLimitKb(problem, value));
  const allSameMemory = memories.every((m) => m === memories[0]);
  const mono = "font-mono tabular-nums";

  return (
    <Card className="h-full gap-0 py-0">
      <CardHeader className="gap-1.5 px-4 pt-4 pb-0 lg:border-b lg:px-5 lg:pb-4">
        <div className="flex items-start justify-between gap-3">
          <h1 className="font-heading min-w-0 text-xl leading-tight font-semibold tracking-tight text-balance">
            <span className="text-muted-foreground">{letter ?? `${t("cp.level", { level: problem.level })} ·`}</span> {problemTitle(problem, lang)}
          </h1>
          <DifficultyBadge difficulty={problem.difficulty} label={t(`cp.difficulty.${problem.difficulty}`)} />
        </div>
        <p className="text-muted-foreground text-xs leading-relaxed">
          {t("cp.contest.problem.timeLimit")}{" "}
          {CP_LANGUAGE_ORDER.map((value, i) => (
            <span key={value}>
              {i > 0 && ", "}
              {language(value)}{" "}
              <span className={mono}>
                {seconds.format(languageTimeLimitMs(problem, value) / 1000)} {t("cp.contest.units.seconds")}
              </span>
            </span>
          ))}
          {` · ${t("cp.contest.problem.memoryLimit")} `}
          {allSameMemory ? (
            <span className={mono}>{formatMemory(memories[0])}</span>
          ) : (
            CP_LANGUAGE_ORDER.map((value, i) => (
              <span key={value}>
                {i > 0 && ", "}
                {language(value)} <span className={mono}>{formatMemory(memories[i])}</span>
              </span>
            ))
          )}
          <span className="max-lg:hidden">
            {` · ${t("cp.contest.problem.points")} `}
            <span className={mono}>{problem.points}</span>
            {` · ${t("cp.contest.problem.partial")}`}
          </span>
        </p>
        {progress && <ProblemProgress progress={progress} />}
      </CardHeader>
      <CardContent className="min-h-0 flex-1 space-y-5 overflow-y-auto px-4 py-4 lg:px-5 [&_:not(pre)>code]:bg-transparent [&_:not(pre)>code]:p-0 [&_ul]:list-['–_'] [&_ul]:pl-3.5">
        <Markdown>{text.statement}</Markdown>
        {[
          { title: t("cp.contest.problem.inputFormat"), body: text.inputFormat },
          { title: t("cp.contest.problem.outputFormat"), body: text.outputFormat },
          { title: t("cp.contest.problem.constraints"), body: text.constraints ? formatConstraintsForDisplay(text.constraints) : "" },
        ]
          .filter((section) => section.body)
          .map((section) => (
            <section key={section.title} className="space-y-2">
              <h2 className="font-sans font-medium">{section.title}</h2>
              <Markdown>{section.body}</Markdown>
            </section>
          ))}
        {problem.samples.map((sample, i) => (
          <section key={sample.id} className="space-y-2">
            <h2 className="font-sans font-medium">{t("cp.contest.problem.sample", { number: i + 1 })}</h2>
            <div className="grid grid-cols-2 gap-3">
              <SampleValue label={t("cp.sampleInput")} value={sample.input} />
              <SampleValue label={t("cp.sampleOutput")} value={sample.expected_output} />
            </div>
          </section>
        ))}
      </CardContent>
    </Card>
  );
}
