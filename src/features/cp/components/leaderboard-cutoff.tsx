"use client";

import { useI18n } from "@/hooks/use-i18n";
import { CP_FINALIST_COUNT } from "@/lib/validations/cp";

// The line under the last team that makes the final, on the preliminary's final standings.
export function LeaderboardCutoff() {
  const { t } = useI18n();
  return (
    <p className="text-success flex items-center gap-3 text-xs font-medium whitespace-normal">
      <span aria-hidden className="bg-success h-0.5 flex-1" />
      {t("cp.contest.board.cutoff", { count: CP_FINALIST_COUNT })}
      <span aria-hidden className="bg-success h-0.5 flex-1" />
    </p>
  );
}
