import { InfoIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { getT } from "@/lib/i18n/get-dictionary";
import { CP_FOCUS_WARNING_LIMIT } from "@/lib/validations/cp";
import type { WarningCountProps } from "@/types/cp";

// The team's warnings for leaving the contest page, with the rule behind them.
export function WarningCount({ count, lang }: WarningCountProps) {
  const t = getT(lang);
  return (
    <p className="text-muted-foreground flex min-w-0 flex-1 items-start gap-1.5 text-xs min-[90rem]:text-sm lg:basis-80 lg:justify-end">
      <InfoIcon aria-hidden className="mt-px size-3.5 shrink-0 min-[90rem]:mt-0.5" />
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
