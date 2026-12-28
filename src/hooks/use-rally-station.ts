"use client";

import { useRef, useState, useTransition } from "react";
import { lookupRallyTeam, recordRallyResult, undoRallyResult } from "@/lib/actions/rally";
import { useI18n } from "@/hooks/use-i18n";
import { feedbackError, feedbackRead, feedbackSaved, feedbackUndone, sayWhenSlow } from "@/lib/rally/feedback";
import type { RallyOutcome, RallyStationView } from "@/types/rally";

// The LO's flow at one post: scan, confirm the team, record, then undo or move to the next team.
// The request id stays the same for one team, so retrying after a dropped connection can't record twice.
export function useRallyStation(postId: string) {
  const { t } = useI18n();
  const [view, setView] = useState<RallyStationView>({ step: "scan" });
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  // When a result was last saved or undone. The two sets of buttons swap places on the screen, so the second tap of a
  // double tap would land on the other one and take the first one back.
  const changedAt = useRef(0);
  const justChanged = () => Date.now() - changedAt.current < 800;

  function fail(message: string) {
    feedbackError();
    setError(message);
  }

  function reset() {
    setError(null);
    setView({ step: "scan" });
  }

  // The answer to an earlier undo was lost: the result is gone, so the LO starts again with this team.
  function alreadyUndone(message: string) {
    if (message !== "rally.errors.alreadyCancelled") return false;
    setView({ step: "scan" });
    return true;
  }

  function lookUp(code: string) {
    if (view.step !== "scan") return;
    feedbackRead();
    setError(null);
    setView({ step: "looking" });
    startTransition(async () => {
      try {
        const found = await sayWhenSlow(t("rally.lo.noAnswer"), lookupRallyTeam({ postId, code }));
        if (found.ok) setView({ step: "team", team: found.data, requestId: crypto.randomUUID(), saving: null });
        else {
          fail(found.message);
          setView({ step: "scan" });
        }
      } catch {
        fail("rally.lo.connectionError");
        setView({ step: "scan" });
      }
    });
  }

  function record(outcome: RallyOutcome) {
    if (view.step !== "team" || view.saving || justChanged()) return;
    const current = view;
    setError(null);
    setView({ ...current, saving: outcome });
    startTransition(async () => {
      try {
        const saved = await sayWhenSlow(
          t("rally.lo.noAnswer"),
          recordRallyResult({ postId, registrationId: current.team.registration_id, outcome, clientRequestId: current.requestId }),
        );
        if (saved.ok) {
          feedbackSaved();
          changedAt.current = Date.now();
          setView({ step: "saved", team: current.team, result: saved.data, undoing: false });
        } else {
          fail(saved.message);
          setView(current);
        }
      } catch {
        fail("rally.lo.connectionError");
        setView(current);
      }
    });
  }

  function undoSaved() {
    if (view.step !== "saved" || view.undoing || justChanged()) return;
    const current = view;
    setError(null);
    setView({ ...current, undoing: true });
    startTransition(async () => {
      try {
        const undone = await sayWhenSlow(t("rally.lo.noAnswer"), undoRallyResult(current.result.result_id));
        if (undone.ok) {
          feedbackUndone();
          changedAt.current = Date.now();
          // Back to the same team with a new request id, so the LO can press the right button.
          setView({ step: "team", team: { ...current.team, result_id: null, outcome: null, points: null, recorded_at: null, undo_until: null }, requestId: crypto.randomUUID(), saving: null });
        } else {
          fail(undone.message);
          if (!alreadyUndone(undone.message)) setView(current);
        }
      } catch {
        fail("rally.lo.connectionError");
        setView(current);
      }
    });
  }

  // Undo a result found by scanning again, or from the list of latest results.
  function undoExisting(resultId: string) {
    if (pending) return;
    setError(null);
    startTransition(async () => {
      try {
        const undone = await sayWhenSlow(t("rally.lo.noAnswer"), undoRallyResult(resultId));
        if (undone.ok) {
          feedbackUndone();
          changedAt.current = Date.now();
          setView((now) =>
            now.step === "team" && now.team.result_id === resultId
              ? { ...now, team: { ...now.team, result_id: null, outcome: null, points: null, recorded_at: null, undo_until: null }, requestId: crypto.randomUUID() }
              : now,
          );
        } else {
          fail(undone.message);
          alreadyUndone(undone.message);
        }
      } catch {
        fail("rally.lo.connectionError");
      }
    });
  }

  return { view, error, pending, lookUp, record, undoSaved, undoExisting, reset };
}
