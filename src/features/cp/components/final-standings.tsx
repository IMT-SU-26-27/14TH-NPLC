import { redirect } from "next/navigation";
import { requireUser } from "@/lib/data/auth";
import { getContestContext, getLeaderboard, listFinishedProblems } from "@/lib/data/cp";
import { localePath } from "@/lib/i18n/config";
import { getT } from "@/lib/i18n/get-dictionary";
import { LeaderboardTable } from "@/features/cp/components/leaderboard-table";
import { ResultHeading } from "@/features/cp/components/result-heading";
import type { LangProps } from "@/types/i18n";

// The preliminary's final standings for participants, once the finalists are announced (proxy and RLS). There is no
// cut-off line: an admin may have picked other teams than the first 15, and participants cannot read the picks.
export async function FinalStandings({ lang }: LangProps) {
  await requireUser("/cp");
  const context = await getContestContext(false);
  // Admins have /cp/leaderboard.
  if (!context) redirect(localePath(lang, "/cp"));
  const { competitionId, registrationId, session } = context;
  const [rows, problems] = await Promise.all([getLeaderboard(competitionId), listFinishedProblems(competitionId)]);
  const t = getT(lang);

  return (
    <>
      <ResultHeading
        lang={lang}
        title={t("cp.contest.board.finalTitle")}
        lead={t("cp.contest.board.order", { round: t("cp.contest.round.preliminary") })}
      />
      <LeaderboardTable
        initialRows={rows}
        problems={problems}
        competitionId={competitionId}
        highlightRegistrationId={registrationId}
        viewer="participant"
        updatedAt={session.updated_at}
        frozenAt={null}
        frozenAuto={false}
        autoFreezeAt={null}
        afterContest
      />
    </>
  );
}
