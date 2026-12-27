import Link from "next/link";
import { CircleOffIcon, ClipboardListIcon, OctagonXIcon } from "lucide-react";
import { requireAdmin } from "@/lib/data/auth";
import { getNwAdminState, getNwSeen } from "@/lib/data/nusantara-war";
import { localePath } from "@/lib/i18n/config";
import { getT } from "@/lib/i18n/get-dictionary";
import { NW_ADMIN_SIGNALS } from "@/lib/nusantara-war/signals";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { NwAdminLive } from "@/features/nusantara-war/components/nw-admin-live";
import { NwBoothsCard } from "@/features/nusantara-war/components/nw-booths-card";
import { NwLeaderboardCard } from "@/features/nusantara-war/components/nw-leaderboard-card";
import { NwResetCard } from "@/features/nusantara-war/components/nw-reset-card";
import { NwRoundControl } from "@/features/nusantara-war/components/nw-round-control";
import { NwRoundsTable } from "@/features/nusantara-war/components/nw-rounds-table";
import { NwSettingsForm } from "@/features/nusantara-war/components/nw-settings-form";
import { NwTeamsCard } from "@/features/nusantara-war/components/nw-teams-card";
import type { LangProps } from "@/types/i18n";

export async function NwAdminSection({ lang }: LangProps) {
  const t = getT(lang);
  await requireAdmin();
  const seen = await getNwSeen(NW_ADMIN_SIGNALS);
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
      <NwAdminLive seen={seen} />
      {state.failedEvents > 0 && (
        <Alert variant="destructive">
          <OctagonXIcon />
          <AlertTitle>{t("nw.admin.events.failedTitle", { count: state.failedEvents })}</AlertTitle>
          <AlertDescription>
            <Link href={localePath(lang, "/admin/rally/nusantara-war/events")}>{t("nw.admin.events.failedOpen")}</Link>
          </AlertDescription>
        </Alert>
      )}
      {state.pendingCorrections > 0 && (
        <Alert>
          <ClipboardListIcon />
          <AlertTitle>{t("nw.admin.corrections.waiting", { count: state.pendingCorrections })}</AlertTitle>
          <AlertDescription>
            <Link href={localePath(lang, "/admin/rally/nusantara-war/corrections")}>{t("nw.admin.corrections.open")}</Link>
          </AlertDescription>
        </Alert>
      )}
      <div className="grid gap-6 lg:grid-cols-2">
        <NwRoundControl rounds={state.rounds} currentRound={state.currentRound} serverNow={state.serverNow} />
        <NwRoundsTable rounds={state.rounds} />
      </div>
      <NwLeaderboardCard mode={state.leaderboardMode} freezeMin={state.settings.freeze_min} />
      <NwTeamsCard teams={state.teams} started={started} maxHp={state.settings.team_max_hp} lang={lang} />
      <NwBoothsCard rounds={state.rounds} closedBooths={state.closedBooths} />
      <NwSettingsForm settings={state.settings} />
      <NwResetCard />
    </div>
  );
}
