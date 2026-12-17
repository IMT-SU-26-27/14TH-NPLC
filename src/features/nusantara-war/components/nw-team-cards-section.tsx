import { UsersIcon } from "lucide-react";
import { requireAdmin } from "@/lib/data/auth";
import { getNwAdminState } from "@/lib/data/nusantara-war";
import { getT } from "@/lib/i18n/get-dictionary";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { NwTeamCard } from "@/features/nusantara-war/components/nw-team-card";
import type { LangProps } from "@/types/i18n";

export async function NwTeamCardsSection({ lang }: LangProps) {
  const t = getT(lang);
  await requireAdmin();
  const teams = (await getNwAdminState())?.teams ?? [];

  if (teams.length === 0) {
    return (
      <Empty className="border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <UsersIcon />
          </EmptyMedia>
          <EmptyTitle>{t("nw.admin.teams.emptyTitle")}</EmptyTitle>
          <EmptyDescription>{t("nw.admin.teams.emptyDescription")}</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  return (
    <div className="grid gap-4 md:grid-cols-2 print:grid-cols-2 print:gap-2">
      {teams.map((team) => (
        <NwTeamCard key={team.registration_id} team={team} lang={lang} />
      ))}
    </div>
  );
}
