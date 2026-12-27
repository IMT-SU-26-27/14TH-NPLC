import { problemLetter } from "@/lib/cp/problem-letter";
import { problemTitle } from "@/lib/cp/problem-text";
import { localePath } from "@/lib/i18n/config";
import { getT } from "@/lib/i18n/get-dictionary";
import { ProblemSwitcherItem } from "@/features/cp/components/problem-switcher-item";
import type { ProblemSwitcherProps } from "@/types/cp";

// The round's problems as letters with the team's result on each: a green check once Accepted, else the wrong attempts.
export function ProblemSwitcher({ problems, currentId, lang }: ProblemSwitcherProps) {
  const t = getT(lang);
  return (
    <nav aria-label={t("cp.contest.switcher.label")} className="flex min-w-0 items-center gap-3">
      <span className="text-muted-foreground shrink-0 text-sm max-lg:sr-only">{t("cp.contest.switcher.heading")}</span>
      <ul className="-m-1 flex gap-1.5 overflow-x-auto p-1 [scrollbar-width:none]">
        {problems.map((problem, index) => {
          const letter = problemLetter(index);
          const current = problem.id === currentId;
          const label = problem.solved
            ? t("cp.contest.switcher.itemAccepted", { letter })
            : problem.wrongAttempts > 0
              ? t("cp.contest.switcher.itemWrong", { letter, count: problem.wrongAttempts })
              : t("cp.contest.switcher.item", { letter });
          return (
            <li key={problem.id}>
              <ProblemSwitcherItem
                href={localePath(lang, `/cp/problems/${problem.id}`)}
                letter={letter}
                title={problemTitle(problem, lang)}
                label={label}
                current={current}
                solved={problem.solved}
                wrongAttempts={problem.wrongAttempts}
              />
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
