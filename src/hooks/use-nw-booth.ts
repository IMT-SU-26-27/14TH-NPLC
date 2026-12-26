"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { dealNwBooth, openNwBooth } from "@/lib/actions/nusantara-war";
import { feedbackError, feedbackRead, feedbackSaved, sayWhenSlow } from "@/lib/rally/feedback";
import { useI18n } from "@/hooks/use-i18n";
import type { NwBooth, NwBoothView, NwCatalog, NwDeal } from "@/types/nusantara-war";

// A booth's flow: scan a team, make deals with it, move to the next team.
export function useNwBooth(booth: NwBooth, initial: NwCatalog) {
  const { t } = useI18n();
  const [view, setView] = useState<NwBoothView>({ catalog: initial, team: null });
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  // Every deal of this team whose answer never arrived, with its key: sent again, also after other deals, the database
  // answers from the first time.
  const unanswered = useRef(new Map<string, string>());
  // Counts the teams: an answer for the one before must not bring it back on screen.
  const visit = useRef(0);

  const clear = () => {
    visit.current++;
    unanswered.current.clear();
    setView((now) => ({ catalog: now.catalog, team: null }));
  };
  // Next.js keeps this page in memory after the LO leaves it. The next LO starts without a team.
  useEffect(() => clear, []);

  async function load(code: string | null) {
    const started = visit.current;
    const result = await openNwBooth(booth, code).catch(() => ({ ok: false as const, message: "rally.lo.connectionError", params: undefined }));
    // Without a code only the prices are new: a team scanned in the meantime stays on screen.
    if (result.ok && visit.current === started) setView((now) => (code === null ? { ...now, catalog: result.data.catalog } : result.data));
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
        const result = await sayWhenSlow(t("rally.lo.noAnswer"), load(code));
        if (result.ok) return;
        feedbackError();
        setError(t(result.message, result.params));
      });
    },
    // True when the deal went through.
    async deal(deal: NwDeal): Promise<boolean> {
      const { team } = view;
      if (!team) return false;
      const started = visit.current;
      // Without the prices and the items: a reload in between can change them on the screen, and it is still the same deal.
      // The database says so if the first one went through.
      const signature = JSON.stringify([team.registration_id, { ...deal, price: undefined, sellPct: undefined, items: undefined }]);
      const key = unanswered.current.get(signature) ?? crypto.randomUUID();
      unanswered.current.set(signature, key);
      try {
        const result = await sayWhenSlow(t("rally.lo.noAnswer"), dealNwBooth({ booth, key, registrationId: team.registration_id, code: team.code, deal }));
        // "errors.generic" also means that the site lost the database's answer.
        if (result.ok || result.message !== "errors.generic") unanswered.current.delete(signature);
        if (result.ok) {
          feedbackSaved();
          toast.success(t(result.message ?? "", result.params));
          if (result.data && visit.current === started) setView(result.data);
          return true;
        }
        feedbackError();
        toast.error(t(result.message, result.params));
        // The price, the owner or the money is not what this screen shows any more.
        if (visit.current === started) await load(team.code);
      } catch {
        feedbackError();
        toast.error(t("rally.lo.connectionError"));
      }
      return false;
    },
    next() {
      setError(null);
      clear();
    },
    refresh: () =>
      startTransition(async () => {
        const result = await load(view.team?.code ?? null);
        if (result.ok) return;
        feedbackError();
        toast.error(t(result.message, result.params));
      }),
    // A team that was just disqualified has no answer any more: the prices and the clock still need theirs.
    async reload() {
      const result = await load(view.team?.code ?? null);
      if (!result.ok && view.team) await load(null);
    },
  };
}
