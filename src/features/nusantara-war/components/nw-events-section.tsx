import { requireAdmin } from "@/lib/data/auth";
import { getNwAdminEvents } from "@/lib/data/nusantara-war";
import { NwEventForm } from "@/features/nusantara-war/components/nw-event-form";
import { NwEventsTable } from "@/features/nusantara-war/components/nw-events-table";
import type { LangProps } from "@/types/i18n";

export async function NwEventsSection({ lang }: LangProps) {
  await requireAdmin();
  const { events, options, currentRound } = await getNwAdminEvents();

  return (
    <div className="space-y-6">
      <NwEventForm options={options} currentRound={currentRound} />
      <NwEventsTable events={events} options={options} lang={lang} />
    </div>
  );
}
