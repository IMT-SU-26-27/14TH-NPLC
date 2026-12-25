import { requireAdmin } from "@/lib/data/auth";
import { getNwMonitor, getNwSeen, getNwWorld } from "@/lib/data/nusantara-war";
import { NwRegionsDisplay } from "@/features/nusantara-war/components/nw-regions-display";

export async function NwRegionsDisplaySection() {
  await requireAdmin();
  const seen = await getNwSeen(["game", "monitor"]);
  const [{ clock, ticker }, { regions }] = await Promise.all([getNwMonitor(), getNwWorld()]);
  return <NwRegionsDisplay regions={regions} clock={clock} ticker={ticker} seen={seen} />;
}
