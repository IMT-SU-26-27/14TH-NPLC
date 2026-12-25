import { CodeIcon } from "lucide-react";
import { requireAdmin } from "@/lib/data/auth";
import { getContestContext, getFinalistPicks, getLeaderboard, listLeaderboardProblems } from "@/lib/data/cp";
import { getT } from "@/lib/i18n/get-dictionary";
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { ContestDisplay } from "@/features/cp/components/contest-display";
import type { LangProps } from "@/types/i18n";

// The hall sees this screen, so it follows the participants' rule: no standings are read while the leaderboard is
// closed, even though an admin opened it, and disqualified teams are left out (RLS only hides those from participants).
export async function ContestDisplaySection({ lang }: LangProps) {
  await requireAdmin();
  const context = await getContestContext(true);
  if (!context) {
    return (
      <Empty className="border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <CodeIcon />
          </EmptyMedia>
          <EmptyTitle>{getT(lang)("admin.cp.noCompetition")}</EmptyTitle>
        </EmptyHeader>
      </Empty>
    );
  }
  const frozenAt = context.session.leaderboard_frozen_at;
  const [rows, problems, { disqualifiedIds }] = await Promise.all([
    frozenAt ? [] : getLeaderboard(context.competitionId),
    listLeaderboardProblems(context.competitionId, context.session.round),
    getFinalistPicks(context.competitionId),
  ]);
  return <ContestDisplay key={frozenAt ?? "live"} context={context} rows={rows} problems={problems} disqualifiedIds={disqualifiedIds} />;
}
