"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { claimNwTeam, loadNwPost, releaseNwTeam, saveNwPost } from "@/lib/actions/nusantara-war";
import { feedbackError, feedbackRead, feedbackSaved, sayWhenSlow } from "@/lib/rally/feedback";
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
  // Kept until a clear answer arrives, so saving again after a lost connection cannot pay twice. "errors.generic" also
  // means that the site lost the database's answer. Until then the slots also stay as they were sent: emptied by a reload,
  // the LO would scan the same teams again and pay them twice.
  const key = useRef<string | null>(null);
  const postId = initial.post.id;

  // Only teams still in a slot count.
  const outcomes = Object.fromEntries(Object.entries(chosen).filter(([id]) => state.slots.some((s) => s.registration_id === id)));

  function run<T>(action: () => Promise<ActionResult<T>>, onOk: (data: T) => void) {
    setError(null);
    startTransition(async () => {
      try {
        const result = await sayWhenSlow(t("rally.lo.noAnswer"), action());
        if (result.ok || result.message !== "errors.generic") key.current = null;
        if (result.ok) onOk(result.data);
        else {
          feedbackError();
          setError(t(result.message, result.params));
          show(await loadNwPost(postId));
        }
      } catch {
        feedbackError();
        setError(t("rally.lo.connectionError"));
      }
    });
  }

  const show = (next: NwPosState | null) => {
    const unanswered = key.current !== null;
    if (next) setState((now) => (unanswered ? { ...next, slots: now.slots } : next));
  };

  // Until the last save has a clear answer, only saving again is safe: a team scanned or taken out now could be paid twice.
  const saveFirst = () => {
    if (key.current) setError(t("nw.post.saveFirst"));
    return key.current !== null;
  };

  // Next.js keeps this page in memory after the LO leaves it: back on it, the slots are read again and nothing is chosen.
  const left = useRef(false);
  useEffect(() => {
    if (left.current) void loadNwPost(postId).then(show, () => {});
    return () => {
      left.current = true;
      key.current = null;
      setChosen({});
      setSaved(null);
      setError(null);
    };
  }, [postId]);

  return {
    state,
    outcomes,
    saved,
    error,
    pending,
    claim(code: string) {
      if (pending || saveFirst()) return;
      feedbackRead();
      run(
        () => claimNwTeam(postId, code),
        (next) => {
          show(next);
          const same = next?.slots.length === state.slots.length && next.slots.every((s) => state.slots.some((x) => x.registration_id === s.registration_id));
          if (same) setError(t("nw.post.alreadyHere"));
        },
      );
    },
    release(registrationId: string) {
      if (saveFirst()) return;
      run(
        () => releaseNwTeam(postId, registrationId),
        (next) => {
          setChosen(Object.fromEntries(Object.entries(outcomes).filter(([id]) => id !== registrationId)));
          show(next);
        },
      );
    },
    // With two teams, choosing one fills in the other when it is still empty or was filled in this way.
    choose(registrationId: string, outcome: NwPosOutcome) {
      const other = state.slots.find((s) => s.registration_id !== registrationId)?.registration_id;
      const previous = outcomes[registrationId];
      const fill = other && (!outcomes[other] || (previous && outcomes[other] === OPPOSITE[previous]));
      setChosen({ ...outcomes, [registrationId]: outcome, ...(fill ? { [other]: OPPOSITE[outcome] } : {}) });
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
