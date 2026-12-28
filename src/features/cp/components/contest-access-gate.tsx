import { getCurrentUser } from "@/lib/data/auth";
import { getOwnCpAccess } from "@/lib/data/cp";
import { ContestFocusMonitor } from "@/features/cp/components/contest-focus-monitor";
import { SingleTabGuard } from "@/features/cp/components/single-tab-guard";
import { TeamDeviceGuard } from "@/features/cp/components/team-device-guard";
import type { ContestAccessGateProps } from "@/types/team-device";

// Participants get one contest tab per browser and, once their team's contest has started, the one-device-per-team lock
// and the leave-the-page monitor; admins previewing the contest get none of them. Before the start any device may open
// the waiting room: the lock would give the team to whichever phone looked first.
export async function ContestAccessGate({ children }: ContestAccessGateProps) {
  const user = await getCurrentUser();
  if (!user || user.role === "admin") return children;

  const access = await getOwnCpAccess();
  return (
    <SingleTabGuard>
      {access && access.session_status !== "scheduled" ? (
        <TeamDeviceGuard competitionId={access.competition_id} monitor={<ContestFocusMonitor live={access.session_status === "live"} />}>
          {children}
        </TeamDeviceGuard>
      ) : (
        children
      )}
    </SingleTabGuard>
  );
}
