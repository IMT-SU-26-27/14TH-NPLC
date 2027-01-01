import { getNwStatus } from "@/lib/data/nusantara-war";
import { getRallyCompetition } from "@/lib/data/rally";
import { TeamDeviceGuard } from "@/components/shared/team-device-guard";
import type { NwDeviceGateProps } from "@/types/nusantara-war";

// One device per team on the team's pages, from the moment the teams are loaded into the game. Whoever does not play is
// sent away by the page itself.
export async function NwDeviceGate({ children }: NwDeviceGateProps) {
  const [{ playing }, competition] = await Promise.all([getNwStatus(), getRallyCompetition()]);
  if (!playing || !competition) return children;
  return (
    <TeamDeviceGuard competitionId={competition.id} competitionType="logic">
      {children}
    </TeamDeviceGuard>
  );
}
