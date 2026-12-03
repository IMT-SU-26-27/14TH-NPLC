import { getT } from "@/lib/i18n/get-dictionary";
import { Badge } from "@/components/ui/badge";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Markdown } from "@/components/shared/markdown";
import { DifficultyBadge } from "@/features/cp/components/difficulty-badge";
import { INTL_LOCALE } from "@/lib/i18n/config";
import { LANGUAGE_TIME_FACTOR } from "@/lib/cp/time-limit";
import type { CpLanguage } from "@/types/cp";
import type { ProblemStatementProps } from "@/types/cp";
import { problemText, problemTitle } from "@/lib/cp/problem-text";

export function ProblemStatement({ problem, lang }: ProblemStatementProps) {
  const t = getT(lang);
  const text = problemText(problem, lang);
  const memory = problem.memory_limit_kb >= 1024 ? `${Math.round(problem.memory_limit_kb / 1024)} MB` : `${problem.memory_limit_kb} KB`;
  const seconds = new Intl.NumberFormat(INTL_LOCALE[lang], { maximumFractionDigits: 2 });
  // Each language's own limit, e.g. "C++ 1 dtk, Java 2 dtk, Python 5 dtk".
  const time = (Object.entries(LANGUAGE_TIME_FACTOR) as [CpLanguage, number][])
    .map(([language, factor]) => `${t(`cp.languages.${language}`)} ${seconds.format((problem.time_limit_ms * factor) / 1000)} ${t("cp.contest.units.seconds")}`)
    .join(", ");

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">
          {t("cp.level", { level: problem.level })} · {problemTitle(problem, lang)}
        </CardTitle>
        <CardAction className="flex items-center gap-2">
          <DifficultyBadge difficulty={problem.difficulty} label={t(`cp.difficulty.${problem.difficulty}`)} />
          <Badge variant="secondary">{t("cp.points", { points: problem.points })}</Badge>
        </CardAction>
      </CardHeader>
      <CardContent className="space-y-5">
        <p className="text-muted-foreground text-sm">{t("cp.limits", { time, memory })}</p>
        <Markdown>{text.statement}</Markdown>
        {[
          { title: t("cp.inputFormat"), body: text.inputFormat },
          { title: t("cp.outputFormat"), body: text.outputFormat },
          { title: t("cp.constraints"), body: text.constraints },
        ]
          .filter((section) => section.body)
          .map((section) => (
            <section key={section.title} className="space-y-2">
              <h3 className="font-medium">{section.title}</h3>
              <Markdown>{section.body}</Markdown>
            </section>
          ))}
        {problem.samples.length > 0 && (
          <>
            <Separator />
            <section className="space-y-3">
              <h3 className="font-medium">{t("cp.samples")}</h3>
              {problem.samples.map((sample, i) => (
                <div key={sample.id} className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <p className="text-muted-foreground text-xs">
                      {t("cp.sampleInput")} {i + 1}
                    </p>
                    <pre className="bg-muted overflow-x-auto rounded-lg p-3 font-mono text-xs">{sample.input || " "}</pre>
                  </div>
                  <div className="space-y-1">
                    <p className="text-muted-foreground text-xs">
                      {t("cp.sampleOutput")} {i + 1}
                    </p>
                    <pre className="bg-muted overflow-x-auto rounded-lg p-3 font-mono text-xs">{sample.expected_output}</pre>
                  </div>
                </div>
              ))}
            </section>
          </>
        )}
      </CardContent>
    </Card>
  );
}
