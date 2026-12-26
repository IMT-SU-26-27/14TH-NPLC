import { notFound, redirect, unstable_rethrow } from "next/navigation";
import { getCpSessionStatus, getOwnWarningCount, getProblemView, getRecentSubmissions, listContestProblems } from "@/lib/data/cp";
import { localePath } from "@/lib/i18n/config";
import { problemLetter } from "@/lib/cp/problem-letter";
import { languageMemoryLimitKb, languageTimeLimitMs } from "@/lib/cp/time-limit";
import { ProblemLoadError } from "@/features/cp/components/problem-load-error";
import { ProblemStatement } from "@/features/cp/components/problem-statement";
import { ProblemSwitcher } from "@/features/cp/components/problem-switcher";
import { ProblemWorkspace } from "@/features/cp/components/problem-workspace";
import { WarningCount } from "@/features/cp/components/warning-count";
import type { ContestProblemBodyProps, CpLanguage } from "@/types/cp";

// Reads one part of the page. A failed read gives null instead of replacing the whole page, and with it the time left.
async function read<T>(part: string, work: Promise<T>): Promise<T | null> {
  try {
    return await work;
  } catch (error) {
    unstable_rethrow(error);
    console.error(`[cp] ${part} not loaded`, error);
    return null;
  }
}

// Everything under the contest bar on the problem page, which shows before this has loaded.
export async function ContestProblemBody({ id, lang, context, isAdmin, userId }: ContestProblemBodyProps) {
  const { registrationId, session } = context;
  const [loaded, problems, warnings] = await Promise.all([
    read("problem", Promise.all([getProblemView(id), registrationId ? getRecentSubmissions(id, registrationId) : []])),
    read("problem list", listContestProblems(context.competitionId, registrationId, session.round)),
    read("warnings", registrationId ? getOwnWarningCount(registrationId) : Promise.resolve(0)),
  ]);
  const switcher = problems && <ProblemSwitcher problems={problems} currentId={id} lang={lang} />;
  const notice = warnings !== null && <WarningCount count={warnings} monitored={!isAdmin} />;

  if (!loaded) {
    return (
      <>
        <div className="flex shrink-0 flex-wrap items-center gap-x-6 gap-y-3 lg:min-h-10 lg:flex-nowrap">
          {switcher}
          {notice}
        </div>
        <ProblemLoadError />
      </>
    );
  }
  const [problem, recent] = loaded;
  if (!problem) {
    // Paused or ended while this page was opening: RLS hides the problem, but it still exists.
    if (!isAdmin && (await getCpSessionStatus(context.competitionId)) !== "live") redirect(localePath(lang, "/cp/waiting"));
    notFound();
  }
  const index = problems?.findIndex((p) => p.id === problem.id) ?? -1;
  const letter = index >= 0 ? problemLetter(index) : null;
  const progress = registrationId && problems ? (problems[index] ?? null) : null;
  const limit = (language: CpLanguage) => ({
    timeMs: languageTimeLimitMs(problem, language),
    memoryKb: languageMemoryLimitKb(problem, language),
  });

  return (
    <ProblemWorkspace
      key={problem.id}
      problemId={problem.id}
      letter={letter}
      team={registrationId ?? userId}
      switcher={switcher}
      warnings={notice}
      statement={<ProblemStatement problem={problem} lang={lang} letter={letter} progress={progress} />}
      recent={recent}
      cooldownSeconds={session.submission_cooldown_seconds}
      limits={{ cpp: limit("cpp"), java: limit("java"), python: limit("python") }}
      bestPoints={progress?.netPoints ?? null}
      endsAt={!isAdmin && session.status === "live" ? session.scheduled_end_at : null}
    />
  );
}
