"use client";

import { DoorClosedIcon } from "lucide-react";
import { useFeedbackAudioUnlock } from "@/hooks/use-feedback-audio-unlock";
import { useI18n } from "@/hooks/use-i18n";
import { useNwBooth } from "@/hooks/use-nw-booth";
import { useNwLive } from "@/hooks/use-nw-live";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { NwBoothAttack } from "@/features/nusantara-war/components/nw-booth-attack";
import { NwBoothDefense } from "@/features/nusantara-war/components/nw-booth-defense";
import { NwBoothInvestment } from "@/features/nusantara-war/components/nw-booth-investment";
import { NwBoothItem } from "@/features/nusantara-war/components/nw-booth-item";
import { NwBoothNews } from "@/features/nusantara-war/components/nw-booth-news";
import { NwBoothRegion } from "@/features/nusantara-war/components/nw-booth-region";
import { NwClock } from "@/features/nusantara-war/components/nw-clock";
import { NwTeamSummary } from "@/features/nusantara-war/components/nw-team-summary";
import { LoScanStep } from "@/features/rally/components/lo-scan-step";
import type { NwBoothStationProps } from "@/types/nusantara-war";

const PANELS = {
  region: NwBoothRegion,
  item: NwBoothItem,
  investment: NwBoothInvestment,
  news: NwBoothNews,
  attack: NwBoothAttack,
  defense: NwBoothDefense,
};

export function NwBoothStation({ booth, initial, seen }: NwBoothStationProps) {
  const { t } = useI18n();
  const { catalog, team, error, pending, open, deal, next, refresh, reload } = useNwBooth(booth, initial);
  useFeedbackAudioUnlock();
  useNwLive(["game"], seen, reload);
  const Panel = PANELS[booth];
  const { clock } = catalog;

  return (
    <div className="space-y-6">
      <NwClock clock={clock} />
      {!catalog.is_open && (
        <Alert variant="destructive">
          <DoorClosedIcon />
          <AlertTitle>{t("nw.errors.booth_closed")}</AlertTitle>
        </Alert>
      )}
      {team ? (
        <>
          <NwTeamSummary team={team} onNext={next} onReload={refresh} disabled={pending} />
          {/* The key empties the panel's own fields for the next team. */}
          <Panel key={team.registration_id} catalog={catalog} team={team} disabled={pending || !catalog.is_open || clock.status !== "running"} onDeal={deal} />
        </>
      ) : (
        <div className="mx-auto max-w-md">
          <LoScanStep busy={pending} error={error} onCode={open} />
        </div>
      )}
    </div>
  );
}
