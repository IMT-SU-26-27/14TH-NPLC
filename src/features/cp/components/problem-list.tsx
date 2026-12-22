import Link from "next/link";
import { ChevronRightIcon, FileCodeIcon, TriangleAlertIcon } from "lucide-react";
import { localePath } from "@/lib/i18n/config";
import { formatMegabytes, formatSeconds, formatSignedScore } from "@/lib/format";
import { getT } from "@/lib/i18n/get-dictionary";
import { problemLetter } from "@/lib/cp/problem-letter";
import { problemTitle } from "@/lib/cp/problem-text";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Empty, EmptyContent, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemMedia, ItemTitle } from "@/components/ui/item";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { RefreshButton } from "@/components/shared/refresh-button";
import { ProblemStatusBadge } from "@/features/cp/components/problem-status-badge";
import type { ProblemListProps } from "@/types/cp";

// Screen 3: the round's problems with the team's result on each. A table from md up, a list of links on phones.
export function ProblemList({ problems, lang }: ProblemListProps) {
  const t = getT(lang);

  if (problems === null || problems.length === 0) {
    const failed = problems === null;
    return (
      <Empty className="bg-card border">
        <EmptyHeader>
          <EmptyMedia variant="icon">{failed ? <TriangleAlertIcon /> : <FileCodeIcon />}</EmptyMedia>
          <EmptyTitle>{t(failed ? "cp.contest.list.loadError" : "cp.contest.list.empty")}</EmptyTitle>
        </EmptyHeader>
        {failed && (
          <EmptyContent>
            <RefreshButton />
          </EmptyContent>
        )}
      </Empty>
    );
  }

  const rows = problems.map((problem, index) => ({
    problem,
    letter: problemLetter(index),
    title: problemTitle(problem, lang),
    href: localePath(lang, `/cp/problems/${problem.id}`),
    status: problem.netPoints === null ? null : { solved: problem.solved, wrong: problem.wrongAttempts },
    meta: [
      t(`cp.difficulty.${problem.difficulty}`),
      problem.netPoints === null
        ? t("cp.points", { points: problem.points })
        : t("cp.contest.list.pointsOf", { points: formatSignedScore(problem.netPoints, lang), max: problem.points }),
    ].join(" · "),
    runtime: problem.solved && problem.bestTimeMs !== null ? formatSeconds(problem.bestTimeMs, lang) : null,
    memory: problem.solved && problem.bestMemoryKb !== null ? formatMegabytes(problem.bestMemoryKb, lang) : null,
  }));

  return (
    <>
      <Card className="py-0 max-md:hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="pl-4" colSpan={2}>
                {t("cp.contest.list.colProblem")}
              </TableHead>
              <TableHead>{t("cp.contest.list.colStatus")}</TableHead>
              <TableHead className="text-right max-lg:hidden">{t("cp.contest.list.colWrong")}</TableHead>
              <TableHead className="text-right">{t("cp.contest.list.colRuntime")}</TableHead>
              <TableHead className="text-right max-lg:hidden">{t("cp.contest.list.colMemory")}</TableHead>
              <TableHead className="pr-4">
                <span className="sr-only">{t("cp.contest.list.open")}</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.problem.id}>
                <TableCell className="w-10 pl-4 font-mono text-base font-semibold">{row.letter}</TableCell>
                <TableCell className="max-w-72 py-3 lg:max-w-96">
                  <p className="truncate font-medium" title={row.title}>
                    {row.title}
                  </p>
                  <p className="text-muted-foreground text-xs">{row.meta}</p>
                </TableCell>
                <TableCell>
                  <ProblemStatusBadge status={row.status} />
                </TableCell>
                <TableCell className="text-right font-mono tabular-nums max-lg:hidden">{row.problem.wrongAttempts}</TableCell>
                <TableCell className="text-right font-mono tabular-nums">{row.runtime ?? "–"}</TableCell>
                <TableCell className="text-right font-mono tabular-nums max-lg:hidden">{row.memory ?? "–"}</TableCell>
                <TableCell className="pr-4 text-right">
                  <Link
                    href={row.href}
                    aria-label={t("cp.contest.list.openProblem", { letter: row.letter, title: row.title })}
                    className={buttonVariants({ variant: "outline", size: "sm" })}
                  >
                    {t("cp.contest.list.open")}
                    <ChevronRightIcon />
                  </Link>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>

      <ItemGroup className="gap-2 md:hidden">
        {rows.map((row) => (
          <div key={row.problem.id} role="listitem">
            <Item variant="outline" className="bg-card flex-nowrap" render={<Link href={row.href} />}>
              <ItemMedia className="w-6 font-mono text-base font-semibold">{row.letter}</ItemMedia>
              <ItemContent className="min-w-0">
                <ItemTitle className="line-clamp-2">{row.title}</ItemTitle>
                <ItemDescription className="text-xs">{row.meta}</ItemDescription>
                <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                  <ProblemStatusBadge status={row.status} />
                  {row.runtime && row.memory && (
                    <span className="text-muted-foreground font-mono text-xs tabular-nums">
                      {row.runtime} {t("cp.contest.units.seconds")} · {row.memory} {t("cp.contest.units.megabytes")}
                    </span>
                  )}
                </span>
              </ItemContent>
              <ItemActions>
                <ChevronRightIcon className="text-muted-foreground size-4" />
              </ItemActions>
            </Item>
          </div>
        ))}
      </ItemGroup>
    </>
  );
}
