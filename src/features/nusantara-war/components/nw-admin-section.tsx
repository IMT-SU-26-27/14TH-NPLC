import { CircleOffIcon } from "lucide-react";
import { requireAdmin } from "@/lib/data/auth";
import { getNwAdminState } from "@/lib/data/nusantara-war";
import { getT } from "@/lib/i18n/get-dictionary";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { NwBoothsCard } from "@/features/nusantara-war/components/nw-booths-card";
import { NwResetCard } from "@/features/nusantara-war/components/nw-reset-card";
import { NwRoundControl } from "@/features/nusantara-war/components/nw-round-control";
import { NwRoundsTable } from "@/features/nusantara-war/components/nw-rounds-table";
import { NwSettingsForm } from "@/features/nusantara-war/components/nw-settings-form";
import { NwTeamsCard } from "@/features/nusantara-war/components/nw-teams-card";
import type { LangProps } from "@/types/i18n";

export async function NwAdminSection({ lang }: LangProps) {
  const t = getT(lang);
  await requireAdmin();
  const state = await getNwAdminState();

  if (!state) {
    return (
      <Empty className="border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <CircleOffIcon />
          </EmptyMedia>
          <EmptyTitle>{t("nw.admin.missingTitle")}</EmptyTitle>
          <EmptyDescription>{t("nw.admin.missingDescription")}</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  const started = state.rounds.some((r) => r.status !== "pending");

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-2">
        <NwRoundControl rounds={state.rounds} currentRound={state.currentRound} />
        <NwRoundsTable rounds={state.rounds} />
      </div>
      <NwTeamsCard teams={state.teams} started={started} maxHp={state.settings.team_max_hp} lang={lang} />
      <NwBoothsCard rounds={state.rounds} closedBooths={state.closedBooths} />
      <NwSettingsForm settings={state.settings} />
      <NwResetCard />
    </div>
  );
}
