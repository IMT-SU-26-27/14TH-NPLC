"use client";

import { useRef, useState, useTransition } from "react";
import { claimNwTeam, loadNwPost, releaseNwTeam, saveNwPost } from "@/lib/actions/nusantara-war";
import { feedbackError, feedbackRead, feedbackSaved } from "@/lib/rally/feedback";
import { useI18n } from "@/hooks/use-i18n";
import type { ActionResult } from "@/types";
import type { NwOutcomes, NwPosOutcome, NwPosSaved, NwPosState } from "@/types/nusantara-war";

const OPPOSITE = { win: "lose", lose: "win", surrender: "win" } as const;

// A post's two slots: put teams in, choose their results, save. The slots live in the database, so a reload or a
// second LO sees the same teams.
export function useNwPost(initial: NwPosState) {
  const { t } = useI18n();
  const [state, setState] = useState(initial);
  const [chosen, setChosen] = useState<NwOutcomes>({});
  const [saved, setSaved] = useState<NwPosSaved[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  // Kept until an answer arrives, so saving again after a lost connection cannot pay twice.
  const key = useRef<string | null>(null);
  const postId = initial.post.id;

  // Only teams still in a slot count.
  const outcomes = Object.fromEntries(Object.entries(chosen).filter(([id]) => state.slots.some((s) => s.registration_id === id)));

  function run<T>(action: () => Promise<ActionResult<T>>, onOk: (data: T) => void) {
    setError(null);
    startTransition(async () => {
      try {
        const result = await action();
        key.current = null;
        if (result.ok) onOk(result.data);
        else {
          feedbackError();
          setError(t(result.message, result.params));
          const now = await loadNwPost(postId);
          if (now) setState(now);
        }
      } catch {
        feedbackError();
        setError(t("rally.lo.connectionError"));
      }
    });
  }

  const show = (next: NwPosState | null) => {
    if (next) setState(next);
  };

  return {
    state,
    outcomes,
    saved,
    error,
    pending,
    claim(code: string) {
      if (pending) return;
      feedbackRead();
      run(() => claimNwTeam(postId, code), show);
    },
    release: (registrationId: string) => run(() => releaseNwTeam(postId, registrationId), show),
    // With two teams, choosing one fills in the other when it is still empty.
    choose(registrationId: string, outcome: NwPosOutcome) {
      const other = state.slots.find((s) => s.registration_id !== registrationId)?.registration_id;
      setChosen({ ...outcomes, [registrationId]: outcome, ...(other && !outcomes[other] ? { [other]: OPPOSITE[outcome] } : {}) });
    },
    save() {
      const requestKey = (key.current ??= crypto.randomUUID());
      run(
        () => saveNwPost({ key: requestKey, postId, outcomes }),
        ({ results, state: next }) => {
          feedbackSaved();
          setSaved(results);
          setChosen({});
          show(next);
        },
      );
    },
    next: () => setSaved(null),
    reload: () => void loadNwPost(postId).then(show, () => {}),
  };
}
