import { getCurrentUser } from "@/lib/data/auth";
import { getContestContext, getOwnCpAccess } from "@/lib/data/cp";
import { resolveLang } from "@/lib/i18n/server";
import { ContestFocusMonitor } from "@/features/cp/components/contest-focus-monitor";
import { LockedContestBar } from "@/features/cp/components/locked-contest-bar";
import { SingleTabGuard } from "@/features/cp/components/single-tab-guard";
import { TeamDeviceGuard } from "@/components/shared/team-device-guard";
import type { ContestAccessGateProps } from "@/types/team-device";

// Participants get one contest tab per browser and, once their team's contest has started, the one-device-per-team lock
// and the leave-the-page monitor; admins previewing the contest get none of them. Before the start any device may open
// the waiting room: the lock would give the team to whichever phone looked first.
export async function ContestAccessGate({ params, children }: ContestAccessGateProps) {
  const user = await getCurrentUser();
  if (!user || user.role === "admin") return children;

  const access = await getOwnCpAccess();
  const context = access ? await getContestContext(false) : null;
  const bar = context ? <LockedContestBar lang={await resolveLang(params)} context={context} /> : null;
  return (
    <SingleTabGuard bar={bar}>
      {access && access.session_status !== "scheduled" ? (
        <TeamDeviceGuard
          competitionId={access.competition_id}
          competitionType="competitive_programming"
          monitor={<ContestFocusMonitor live={access.session_status === "live"} />}
          bar={bar}
        >
          {children}
        </TeamDeviceGuard>
      ) : (
        children
      )}
    </SingleTabGuard>
  );
}
