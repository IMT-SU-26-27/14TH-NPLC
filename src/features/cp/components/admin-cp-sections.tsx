import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeftIcon, EyeIcon, EyeOffIcon, FileCodeIcon, ListChecksIcon, MonitorIcon, PencilIcon, PlusIcon } from "lucide-react";
import { requireAdmin } from "@/lib/data/auth";
import { countSubmissionsBeingJudged, getAdminContest, getAdminProblem, getFinalistPicks, getLeaderboard, listCpCompetitions } from "@/lib/data/cp";
import { localePath } from "@/lib/i18n/config";
import { finalistCutoff } from "@/lib/cp/finalist-cutoff";
import { CP_FINALIST_COUNT } from "@/lib/validations/cp";
import { getT } from "@/lib/i18n/get-dictionary";
import { resolveLang } from "@/lib/i18n/server";
import { uuidSchema } from "@/lib/validations/admin";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ContestControl } from "@/features/cp/components/contest-control";
import { DifficultyBadge } from "@/features/cp/components/difficulty-badge";
import { DeleteProblemButton } from "@/features/cp/components/delete-problem-button";
import { FinalRoundCard } from "@/features/cp/components/final-round-card";
import { ProblemForm } from "@/features/cp/components/problem-form";
import { ProblemStatement } from "@/features/cp/components/problem-statement";
import { LeaderboardFreezeButton } from "@/features/cp/components/leaderboard-freeze-button";
import { LeaderboardTable } from "@/features/cp/components/leaderboard-table";
import type { AdminCpSectionProps, AdminProblemPageProps, AdminProblemPreviewPageProps, ProblemView } from "@/types/cp";

export async function AdminCpSection({ lang, searchParams }: AdminCpSectionProps) {
  const t = getT(lang);
  await requireAdmin();
  const [{ competition }, competitions] = await Promise.all([searchParams, listCpCompetitions()]);
  const selected = competitions.find((c) => c.id === competition) ?? competitions[0];

  if (!selected) {
    return (
      <Empty className="border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <FileCodeIcon />
          </EmptyMedia>
          <EmptyTitle>{t("admin.cp.noCompetition")}</EmptyTitle>
        </EmptyHeader>
      </Empty>
    );
  }
  // Read before the standings: once this is 0, every submission is in them.
  const judging = await countSubmissionsBeingJudged(selected.id);
  const [contest, leaderboard, picks] = await Promise.all([
    getAdminContest(selected.id),
    getLeaderboard(selected.id),
    getFinalistPicks(selected.id),
  ]);
  if (!contest) notFound();

  return (
    <div className="space-y-6">
      {competitions.length > 1 && (
        <div className="flex flex-wrap gap-1">
          {competitions.map((c) => (
            <Link
              key={c.id}
              href={`${localePath(lang, "/admin/cp")}?competition=${c.id}`}
              className={buttonVariants({ variant: c.id === selected.id ? "secondary" : "ghost", size: "sm" })}
            >
              {c.name}
            </Link>
          ))}
        </div>
      )}
      <ContestControl contest={contest} />
      <FinalRoundCard
        contest={contest}
        judging={judging}
        standings={leaderboard}
        finalistIds={picks.finalistIds}
        disqualifiedIds={picks.disqualifiedIds}
      />
      <Card>
        <CardHeader>
          <CardTitle>{t("cp.leaderboard")}</CardTitle>
          <CardDescription>{t("admin.cp.leaderboardLead")}</CardDescription>
          <CardAction className="flex flex-wrap justify-end gap-2">
            <Link href={localePath(lang, "/admin/cp/display")} target="_blank" className={buttonVariants({ variant: "outline", size: "sm" })}>
              <MonitorIcon />
              {t("admin.cp.display")}
            </Link>
            <LeaderboardFreezeButton competitionId={contest.competitionId} frozen={!!contest.session.leaderboard_frozen_at} />
          </CardAction>
        </CardHeader>
        <CardContent>
          <LeaderboardTable
            key={contest.session.leaderboard_frozen_at ?? "live"}
            initialRows={leaderboard}
            problems={contest.problems.filter((p) => p.is_published && p.round === contest.session.round)}
            competitionId={contest.competitionId}
            highlightRegistrationId={null}
            viewer="admin"
            updatedAt={contest.session.updated_at}
            frozenAt={contest.session.leaderboard_frozen_at}
            frozenAuto={contest.session.leaderboard_frozen_auto}
            autoFreezeAt={contest.autoFreezeAt}
            cutoffAfter={contest.session.status === "ended" && contest.session.round === "preliminary" ? finalistCutoff(leaderboard, picks.disqualifiedIds, CP_FINALIST_COUNT) : null}
          />
        </CardContent>
      </Card>
      <Card>
        <CardHeader className="max-sm:has-data-[slot=card-action]:grid-cols-1">
          <CardTitle>{t("admin.cp.problems")}</CardTitle>
          <CardDescription>{t("admin.cp.problemsLead")}</CardDescription>
          <CardAction className="flex flex-wrap gap-2 max-sm:col-start-1 max-sm:row-span-1 max-sm:row-start-3 max-sm:justify-self-start">
            <Link href={`${localePath(lang, "/admin/cp/submissions")}?competition=${contest.competitionId}`} className={buttonVariants({ variant: "outline", size: "sm" })}>
              <ListChecksIcon />
              {t("admin.submissions.title")}
            </Link>
            <Link href={`${localePath(lang, "/admin/cp/activity")}?competition=${contest.competitionId}`} className={buttonVariants({ variant: "outline", size: "sm" })}>
              <EyeOffIcon />
              {t("admin.focus.title")}
            </Link>
            <Link href={`${localePath(lang, "/admin/cp/problems/new")}?competition=${contest.competitionId}`} className={buttonVariants({ size: "sm" })}>
              <PlusIcon />
              {t("admin.cp.newProblem")}
            </Link>
          </CardAction>
        </CardHeader>
        <CardContent>
          {contest.problems.length === 0 ? (
            <Empty className="border">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <FileCodeIcon />
                </EmptyMedia>
                <EmptyTitle>{t("admin.cp.emptyTitle")}</EmptyTitle>
                <EmptyDescription>{t("admin.cp.emptyDescription")}</EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("admin.cp.form.round")}</TableHead>
                  <TableHead className="w-16">{t("admin.cp.form.level")}</TableHead>
                  <TableHead>{t("admin.cp.form.titleLabel")}</TableHead>
                  <TableHead>{t("admin.cp.form.difficulty")}</TableHead>
                  <TableHead className="text-right">{t("admin.cp.form.points")}</TableHead>
                  <TableHead>{t("admin.cp.form.testCases")}</TableHead>
                  <TableHead>{t("admin.registrations.status")}</TableHead>
                  <TableHead className="w-32" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {contest.problems.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell>
                      <Badge variant={p.round === "final" ? "secondary" : "outline"}>{t(`admin.cp.round.${p.round}`)}</Badge>
                    </TableCell>
                    <TableCell className="tabular-nums">{p.level}</TableCell>
                    <TableCell>
                      <Link href={localePath(lang, `/admin/cp/problems/${p.id}`)} className="font-medium underline-offset-4 hover:underline">
                        {p.title}
                      </Link>
                    </TableCell>
                    <TableCell>
                      <DifficultyBadge difficulty={p.difficulty} label={t(`cp.difficulty.${p.difficulty}`)} />
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{p.points}</TableCell>
                    <TableCell>{t("admin.cp.tests", { count: p.testCaseCount })}</TableCell>
                    <TableCell>
                      <Badge variant={p.is_published ? "default" : "outline"}>{p.is_published ? t("admin.cp.published") : t("admin.cp.draft")}</Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center justify-end gap-1">
                        <Link
                          href={localePath(lang, `/admin/cp/problems/${p.id}/preview`)}
                          className={buttonVariants({ variant: "ghost", size: "icon-sm" })}
                          aria-label={t("admin.cp.previewProblem")}
                          title={t("admin.cp.previewProblem")}
                        >
                          <EyeIcon />
                        </Link>
                        <Link
                          href={localePath(lang, `/admin/cp/problems/${p.id}`)}
                          className={buttonVariants({ variant: "ghost", size: "icon-sm" })}
                          aria-label={t("admin.cp.editProblem")}
                          title={t("admin.cp.editProblem")}
                        >
                          <PencilIcon />
                        </Link>
                        <DeleteProblemButton problemId={p.id} />
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// New problem (no id; competition from ?competition=) or edit an existing one.
export async function AdminProblemSection({ params, searchParams }: AdminProblemPageProps) {
  const lang = await resolveLang(params);
  const t = getT(lang);
  await requireAdmin();
  const [{ id }, { competition }] = await Promise.all([params, searchParams]);

  let problem = null;
  let competitionId = competition;
  if (id) {
    if (!uuidSchema.safeParse(id).success) notFound();
    problem = await getAdminProblem(id);
    if (!problem) notFound();
    competitionId = problem.competition_id;
  }
  if (!competitionId || !uuidSchema.safeParse(competitionId).success) notFound();

  return (
    <div className="space-y-6">
      <Link href={`${localePath(lang, "/admin/cp")}?competition=${competitionId}`} className={buttonVariants({ variant: "ghost", size: "sm", className: "-ml-2" })}>
        <ArrowLeftIcon />
        {t("admin.cp.title")}
      </Link>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-heading text-2xl font-semibold tracking-tight">{problem ? problem.title : t("admin.cp.newProblem")}</h1>
        {problem && (
          <Link href={localePath(lang, `/admin/cp/problems/${problem.id}/preview`)} className={buttonVariants({ variant: "outline", size: "sm" })}>
            <EyeIcon />
            {t("admin.cp.previewProblem")}
          </Link>
        )}
      </div>
      {/* A save gives every test case a new id and deletes its uploaded file, so the form starts again from the saved row. */}
      <ProblemForm key={problem?.updated_at ?? "new"} competitionId={competitionId} problem={problem} />
    </div>
  );
}

// Participant view of a problem (draft or published) so admins can verify LaTeX, limits, and samples.
export async function AdminProblemPreviewSection({ params }: AdminProblemPreviewPageProps) {
  const lang = await resolveLang(params);
  const t = getT(lang);
  await requireAdmin();
  const { id } = await params;

  if (!uuidSchema.safeParse(id).success) notFound();
  const problem = await getAdminProblem(id);
  if (!problem) notFound();

  const view: ProblemView = {
    ...problem,
    samples: problem.testCases.filter((c) => c.is_sample),
  };

  return (
    <div className="space-y-6">
      <Link href={`${localePath(lang, "/admin/cp")}?competition=${problem.competition_id}`} className={buttonVariants({ variant: "ghost", size: "sm", className: "-ml-2" })}>
        <ArrowLeftIcon />
        {t("admin.cp.title")}
      </Link>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-heading text-2xl font-semibold tracking-tight">{t("admin.cp.previewProblem")}</h1>
            <Badge variant={problem.round === "final" ? "secondary" : "outline"}>{t(`admin.cp.round.${problem.round}`)}</Badge>
            <Badge variant={problem.is_published ? "default" : "outline"}>{problem.is_published ? t("admin.cp.published") : t("admin.cp.draft")}</Badge>
          </div>
          <p className="text-muted-foreground text-sm">{t("admin.cp.previewLead")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-md border p-0.5">
            <Link href={localePath("id", `/admin/cp/problems/${problem.id}/preview`)} className={buttonVariants({ variant: lang === "id" ? "secondary" : "ghost", size: "xs" })}>
              ID
            </Link>
            <Link href={localePath("en", `/admin/cp/problems/${problem.id}/preview`)} className={buttonVariants({ variant: lang === "en" ? "secondary" : "ghost", size: "xs" })}>
              EN
            </Link>
          </div>
          <Link href={localePath(lang, `/admin/cp/problems/${problem.id}`)} className={buttonVariants({ variant: "outline", size: "sm" })}>
            <PencilIcon />
            {t("admin.cp.editProblem")}
          </Link>
        </div>
      </div>
      <ProblemStatement problem={view} lang={lang} />
    </div>
  );
}
