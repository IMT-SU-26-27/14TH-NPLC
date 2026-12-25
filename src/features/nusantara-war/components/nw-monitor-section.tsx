import { requireAdmin } from "@/lib/data/auth";
import { getNwMonitor, getNwSeen } from "@/lib/data/nusantara-war";
import { NwMonitor } from "@/features/nusantara-war/components/nw-monitor";

export async function NwMonitorSection() {
  await requireAdmin();
  const seen = await getNwSeen(["game", "monitor"]);
  return <NwMonitor state={await getNwMonitor()} seen={seen} />;
}
