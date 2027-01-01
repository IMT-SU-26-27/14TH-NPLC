import { requireAdmin } from "@/lib/data/auth";
import { getRallyCompetition } from "@/lib/data/rally";
import { TeamDevicesCard } from "@/components/shared/team-devices-card";
import type { LangProps } from "@/types/i18n";

export async function NwAdminDevicesSection({ lang }: LangProps) {
  await requireAdmin();
  const competition = await getRallyCompetition();
  return competition && <TeamDevicesCard competitionId={competition.id} lang={lang} />;
}
