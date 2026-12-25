import { requireAdmin } from "@/lib/data/auth";
import { getNwAdminCorrections } from "@/lib/data/nusantara-war";
import { NwAdjustItemsForm } from "@/features/nusantara-war/components/nw-adjust-items-form";
import { NwCorrectionsCard } from "@/features/nusantara-war/components/nw-corrections-card";
import type { LangProps } from "@/types/i18n";

export async function NwCorrectionsSection({ lang }: LangProps) {
  await requireAdmin();
  const { corrections, teams, items } = await getNwAdminCorrections();

  return (
    <div className="space-y-6">
      <NwCorrectionsCard corrections={corrections} lang={lang} />
      <NwAdjustItemsForm teams={teams} items={items} />
    </div>
  );
}
