"use client";

import { useEffect } from "react";
import { toast } from "sonner";
import { updateNwRound } from "@/lib/actions/admin-nusantara-war";
import { keepInputOnError } from "@/lib/keep-input";
import { useFormAction } from "@/hooks/use-form-action";
import { useI18n } from "@/hooks/use-i18n";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { TableCell, TableRow } from "@/components/ui/table";
import { NwRoundStatusBadge } from "@/features/nusantara-war/components/nw-round-status-badge";
import type { NwRoundRowProps } from "@/types/nusantara-war";

// Only rounds that have not started can change. The inputs sit in other cells and join the form by its id.
export function NwRoundRow({ round }: NwRoundRowProps) {
  const [state, action, pending] = useFormAction(updateNwRound.bind(null, round));
  const { t } = useI18n();
  const formId = `nw-round-${round.number}`;
  const editable = round.status === "pending";
  const errors = state.fieldErrors ?? {};

  useEffect(() => {
    if (state.status === "success" && state.message) toast.success(t(state.message));
    if (state.status === "error" && state.message) toast.error(t(state.message, state.params));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- toast once per action result
  }, [state]);

  return (
    <TableRow>
      <TableCell className="font-medium">{round.number}</TableCell>
      <TableCell>
        {editable ? (
          <Input
            key={round.duration_sec}
            form={formId}
            name="durationMin"
            type="number"
            min={1}
            max={240}
            defaultValue={round.duration_sec / 60}
            aria-label={t("nw.admin.rounds.minutesOf", { round: round.number })}
            aria-invalid={!!errors.durationMin}
            className="w-20"
            required
          />
        ) : (
          <span className="tabular-nums">{round.duration_sec / 60}</span>
        )}
      </TableCell>
      <TableCell>
        {editable ? (
          <Input
            key={round.value_multiplier}
            form={formId}
            name="multiplier"
            type="number"
            min={0.001}
            step={0.001}
            defaultValue={round.value_multiplier}
            aria-label={t("nw.admin.rounds.multiplierOf", { round: round.number })}
            aria-invalid={!!errors.multiplier}
            className="w-20"
            required
          />
        ) : (
          <span className="tabular-nums">×{round.value_multiplier}</span>
        )}
      </TableCell>
      <TableCell>
        <NwRoundStatusBadge status={round.status} />
      </TableCell>
      <TableCell>
        {editable && (
          <form id={formId} action={action} onReset={keepInputOnError(state)}>
            <input type="hidden" name="number" value={round.number} />
            <Button type="submit" size="sm" variant="outline" disabled={pending}>
              {pending && <Spinner />}
              {t("common.save")}
            </Button>
          </form>
        )}
      </TableCell>
    </TableRow>
  );
}
