import { requireAdmin } from "@/lib/data/auth";
import { getNwAdminCorrections, getNwSeen } from "@/lib/data/nusantara-war";
import { NW_ADMIN_SIGNALS } from "@/lib/nusantara-war/signals";
import { NwAdjustItemsForm } from "@/features/nusantara-war/components/nw-adjust-items-form";
import { NwAdminLive } from "@/features/nusantara-war/components/nw-admin-live";
import { NwCorrectionsCard } from "@/features/nusantara-war/components/nw-corrections-card";
import type { LangProps } from "@/types/i18n";

export async function NwCorrectionsSection({ lang }: LangProps) {
  await requireAdmin();
  const seen = await getNwSeen(NW_ADMIN_SIGNALS);
  const { corrections, teams, items } = await getNwAdminCorrections();

  return (
    <div className="space-y-6">
      <NwAdminLive seen={seen} />
      <NwCorrectionsCard corrections={corrections} lang={lang} />
      <NwAdjustItemsForm teams={teams} items={items} />
    </div>
  );
}
