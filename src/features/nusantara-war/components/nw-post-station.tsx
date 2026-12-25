"use client";

import { useState } from "react";
import { OctagonXIcon, PlusIcon } from "lucide-react";
import { formatMoney } from "@/lib/nusantara-war/format";
import { useFeedbackAudioUnlock } from "@/hooks/use-feedback-audio-unlock";
import { useI18n } from "@/hooks/use-i18n";
import { useNwLive } from "@/hooks/use-nw-live";
import { useNwPost } from "@/hooks/use-nw-post";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { NwClock } from "@/features/nusantara-war/components/nw-clock";
import { NwPostResults } from "@/features/nusantara-war/components/nw-post-results";
import { NwPostSlot } from "@/features/nusantara-war/components/nw-post-slot";
import { NwSavedResults } from "@/features/nusantara-war/components/nw-saved-results";
import { LoScanStep } from "@/features/rally/components/lo-scan-step";
import type { NwPostStationProps } from "@/types/nusantara-war";

// One post: scan one team (plays alone) or two (against each other), choose the results, save.
export function NwPostStation({ initial, seen }: NwPostStationProps) {
  const { t } = useI18n();
  const { state, outcomes, saved, error, pending, claim, release, choose, save, next, reload } = useNwPost(initial);
  const [adding, setAdding] = useState(false);
  useFeedbackAudioUnlock();
  useNwLive(["game"], seen, reload);

  const { slots, post } = state;
  const scanning = slots.length === 0 || (adding && slots.length === 1);

  return (
    <div className="space-y-8">
      <NwClock key={state.clock.server_now} clock={state.clock} />
      {saved ? (
        <NwSavedResults
          results={saved}
          onNext={() => {
            setAdding(false);
            next();
          }}
        />
      ) : (
        <div className="space-y-4">
          {slots.map((slot) => (
            <NwPostSlot
              key={slot.registration_id}
              slot={slot}
              outcome={outcomes[slot.registration_id]}
              disabled={pending}
              onOutcome={(outcome) => choose(slot.registration_id, outcome)}
              onRelease={() => release(slot.registration_id)}
            />
          ))}
          {scanning ? (
            <LoScanStep busy={pending} error={error} onCode={claim} />
          ) : (
            <>
              {error && (
                <Alert variant="destructive">
                  <OctagonXIcon />
                  <AlertTitle>{error}</AlertTitle>
                </Alert>
              )}
              {slots.length === 1 && (
                <Button variant="outline" className="h-12 w-full" disabled={pending} onClick={() => setAdding(true)}>
                  <PlusIcon />
                  {t("nw.post.addOpponent")}
                </Button>
              )}
              <p className="text-muted-foreground text-center text-sm">
                {t("nw.post.rewards", { win: formatMoney(post.win_reward), lose: formatMoney(post.lose_reward) })}
              </p>
              <Button className="h-16 w-full text-lg" disabled={pending || slots.some((s) => !outcomes[s.registration_id])} onClick={save}>
                {pending && <Spinner />}
                {t("nw.post.save")}
              </Button>
            </>
          )}
          {scanning && slots.length === 1 && (
            <Button variant="ghost" className="w-full" disabled={pending} onClick={() => setAdding(false)}>
              {t("nw.post.playAlone")}
            </Button>
          )}
        </div>
      )}
      <NwPostResults results={state.recent} onChanged={reload} />
    </div>
  );
}
