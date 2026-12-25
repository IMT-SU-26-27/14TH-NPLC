import { getCurrentUser } from "@/lib/data/auth";
import { getOwnCpAccess } from "@/lib/data/cp";
import { ContestFocusMonitor } from "@/features/cp/components/contest-focus-monitor";
import { SingleTabGuard } from "@/features/cp/components/single-tab-guard";
import { TeamDeviceGuard } from "@/features/cp/components/team-device-guard";
import type { ContestAccessGateProps } from "@/types/team-device";

// Participants get one contest tab per browser, the leave-the-page monitor and, with an accepted team, the
// one-device-per-team lock; admins previewing the contest get none of them.
export async function ContestAccessGate({ children }: ContestAccessGateProps) {
  const user = await getCurrentUser();
  if (!user || user.role === "admin") return children;

  const access = await getOwnCpAccess();
  const monitor = <ContestFocusMonitor live={access?.live ?? false} />;
  return (
    <SingleTabGuard>
      {access ? (
        <TeamDeviceGuard competitionId={access.competitionId} monitor={monitor}>
          {children}
        </TeamDeviceGuard>
      ) : (
        <>
          {monitor}
          {children}
        </>
      )}
    </SingleTabGuard>
  );
}
