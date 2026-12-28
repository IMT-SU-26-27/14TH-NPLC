import { requireAdmin } from "@/lib/data/auth";
import { getNwAdminEvents, getNwSeen } from "@/lib/data/nusantara-war";
import { NW_ADMIN_SIGNALS } from "@/lib/nusantara-war/signals";
import { NwAdminLive } from "@/features/nusantara-war/components/nw-admin-live";
import { NwEventForm } from "@/features/nusantara-war/components/nw-event-form";
import { NwEventsTable } from "@/features/nusantara-war/components/nw-events-table";
import type { LangProps } from "@/types/i18n";

export async function NwEventsSection({ lang }: LangProps) {
  await requireAdmin();
  const seen = await getNwSeen(NW_ADMIN_SIGNALS);
  const { events, options, currentRound } = await getNwAdminEvents();

  return (
    <div className="space-y-6">
      <NwAdminLive seen={seen} />
      <NwEventForm options={options} currentRound={currentRound} />
      <NwEventsTable events={events} options={options} lang={lang} />
    </div>
  );
}
