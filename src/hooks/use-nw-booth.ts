"use client";

import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { dealNwBooth, openNwBooth } from "@/lib/actions/nusantara-war";
import { feedbackError, feedbackRead, feedbackSaved } from "@/lib/rally/feedback";
import { useI18n } from "@/hooks/use-i18n";
import type { NwBooth, NwBoothView, NwCatalog, NwDeal } from "@/types/nusantara-war";

// A booth's flow: scan a team, make deals with it, move to the next team.
export function useNwBooth(booth: NwBooth, initial: NwCatalog) {
  const { t } = useI18n();
  const [view, setView] = useState<NwBoothView>({ catalog: initial, team: null });
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  // A deal whose answer never arrived keeps its key: sent again, the database answers from the first time.
  const unanswered = useRef<{ deal: string; key: string } | null>(null);

  async function load(code: string | null) {
    const result = await openNwBooth(booth, code).catch(() => ({ ok: false as const, message: "rally.lo.connectionError", params: undefined }));
    if (result.ok) setView(result.data);
    return result;
  }

  return {
    ...view,
    error,
    pending,
    open(code: string) {
      if (pending) return;
      feedbackRead();
      setError(null);
      startTransition(async () => {
        const result = await load(code);
        if (result.ok) return;
        feedbackError();
        setError(t(result.message, result.params));
      });
    },
    // True when the deal went through.
    async deal(deal: NwDeal): Promise<boolean> {
      const { team } = view;
      if (!team) return false;
      const signature = JSON.stringify([team.registration_id, deal]);
      const key = unanswered.current?.deal === signature ? unanswered.current.key : crypto.randomUUID();
      unanswered.current = { deal: signature, key };
      try {
        const result = await dealNwBooth({ booth, key, registrationId: team.registration_id, code: team.code, deal });
        unanswered.current = null;
        if (result.ok) {
          feedbackSaved();
          toast.success(t(result.message ?? "", result.params));
          if (result.data) setView(result.data);
          return true;
        }
        feedbackError();
        toast.error(t(result.message, result.params));
        // The price, the owner or the money is not what this screen shows any more.
        await load(team.code);
      } catch {
        feedbackError();
        toast.error(t("rally.lo.connectionError"));
      }
      return false;
    },
    next() {
      setError(null);
      unanswered.current = null;
      setView({ catalog: view.catalog, team: null });
    },
    reload: () => void load(view.team?.code ?? null),
  };
}
