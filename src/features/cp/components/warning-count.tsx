"use client";

import { InfoIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { useFocusWarning } from "@/hooks/use-focus-warning";
import { useI18n } from "@/hooks/use-i18n";
import { CP_FOCUS_WARNING_LIMIT } from "@/lib/validations/cp";
import { FocusWarningBanner } from "@/features/cp/components/focus-warning-banner";
import type { WarningCountProps } from "@/types/cp";

// The team's warnings for leaving the contest page, with the rule behind them. A new warning takes its place as a
// banner until it is dismissed.
export function WarningCount({ count }: WarningCountProps) {
  const { t } = useI18n();
  const { warning, dismiss } = useFocusWarning();

  if (warning) {
    return (
      <div className="min-w-0 flex-1 max-lg:basis-full lg:basis-80">
        <FocusWarningBanner warning={warning} onDismiss={dismiss} />
      </div>
    );
  }
  return (
    <p className="text-muted-foreground flex min-w-0 flex-1 items-center gap-1.5 text-xs min-[90rem]:text-sm lg:basis-80 lg:justify-end">
      <InfoIcon aria-hidden className="size-3.5 shrink-0" />
      <span>
        <strong
          className={cn(
            "text-foreground font-semibold",
            count > 0 && "text-warning",
            count >= CP_FOCUS_WARNING_LIMIT && "text-destructive",
          )}
        >
          {t("cp.contest.switcher.warnings", { count, limit: CP_FOCUS_WARNING_LIMIT })}
        </strong>
        {" · "}
        {t("cp.contest.switcher.warningRule")}
      </span>
    </p>
  );
}
