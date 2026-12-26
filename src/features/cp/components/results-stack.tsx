"use client";

import { useI18n } from "@/hooks/use-i18n";
import { Card } from "@/components/ui/card";
import { LatestResult } from "@/features/cp/components/latest-result";
import { SubmissionHistory } from "@/features/cp/components/submission-history";
import { VerdictGuideButton } from "@/features/cp/components/verdict-guide-button";
import type { ResultsPanelProps } from "@/types/cp";

// The Result tab on phones: the last result, then the history below it. The page scrolls, not the cards.
export function ResultsStack(props: ResultsPanelProps) {
  const { t } = useI18n();
  const count = props.recent[0]?.number ?? 0;
  return (
    <div className="space-y-3">
      <Card className="gap-0 p-3.5">
        <LatestResult {...props} />
      </Card>
      <Card className="gap-0 p-3.5 pt-1.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-sans font-medium">
            {t("cp.contest.panel.historyTab")} {count > 0 && <span className="text-muted-foreground">{count}</span>}
          </h3>
          <VerdictGuideButton />
        </div>
        <SubmissionHistory recent={props.recent} />
      </Card>
    </div>
  );
}
