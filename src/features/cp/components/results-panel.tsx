"use client";

import { useI18n } from "@/hooks/use-i18n";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { LatestResult } from "@/features/cp/components/latest-result";
import { SubmissionHistory } from "@/features/cp/components/submission-history";
import { VerdictGuideButton } from "@/features/cp/components/verdict-guide-button";
import type { ResultsPanelProps } from "@/types/cp";

// The results under the editor from 1024px. Fills its parent; the tab contents scroll.
export function ResultsPanel(props: ResultsPanelProps) {
  const { t } = useI18n();
  const { recent, pending } = props;
  // The one being judged counts already; it drops out again if it is refused.
  const count = pending?.kind === "submit" ? pending.number : (recent[0]?.number ?? 0);
  const content = "min-h-0 overflow-y-auto p-4";
  const trigger = "data-active:bg-card px-2.5";

  return (
    <Card className="h-full gap-0 py-0">
      <Tabs defaultValue="result" className="min-h-0 flex-1 gap-0">
        <div className="flex items-center justify-between gap-2 border-b px-2.5 py-2">
          <TabsList className="bg-accent">
            <TabsTrigger value="result" className={trigger}>
              {t("cp.contest.panel.tab")}
            </TabsTrigger>
            <TabsTrigger value="history" className={trigger}>
              {count > 0 ? t("cp.contest.panel.historyTabCount", { count }) : t("cp.contest.panel.historyTab")}
            </TabsTrigger>
          </TabsList>
          <VerdictGuideButton />
        </div>
        <TabsContent value="result" className={content}>
          <LatestResult {...props} />
        </TabsContent>
        <TabsContent value="history" className={content}>
          <SubmissionHistory recent={recent} />
        </TabsContent>
      </Tabs>
    </Card>
  );
}
