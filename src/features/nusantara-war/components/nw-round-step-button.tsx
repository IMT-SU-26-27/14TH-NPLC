"use client";

import { changeNwRound } from "@/lib/actions/admin-nusantara-war";
import { useConfirmAction } from "@/hooks/use-confirm-action";
import { useI18n } from "@/hooks/use-i18n";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { NwConfirmButton } from "@/features/nusantara-war/components/nw-confirm-button";
import type { NwRoundStepButtonProps } from "@/types/nusantara-war";

// Start and convert change every team's money, so they ask first. Pause and resume act at once: they are pressed
// when something goes wrong on the floor and must not wait for a second click.
export function NwRoundStepButton({ step, round, variant = "default", disabled = false }: NwRoundStepButtonProps) {
  const { t } = useI18n();
  const { pending, run } = useConfirmAction();
  const texts = `nw.admin.round.step.${step}`;
  const act = changeNwRound.bind(null, step, round);

  if (step === "start" || step === "convert") {
    return <NwConfirmButton texts={texts} params={{ round: round ?? "" }} action={act} variant={variant} size="default" />;
  }
  return (
    <Button variant={variant} disabled={pending || disabled} onClick={() => run(act, `${texts}.done`)}>
      {pending && <Spinner />}
      {t(`${texts}.label`)}
    </Button>
  );
}
