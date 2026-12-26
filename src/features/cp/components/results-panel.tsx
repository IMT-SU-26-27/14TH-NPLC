"use client";

import { CircleQuestionMarkIcon, InboxIcon } from "lucide-react";
import { openVerdictGuide } from "@/lib/cp/verdict-guide";
import { useI18n } from "@/hooks/use-i18n";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { JudgingProgress } from "@/features/cp/components/judging-progress";
import { RefusedNotice } from "@/features/cp/components/refused-notice";
import { SubmissionHistory } from "@/features/cp/components/submission-history";
import { SubmissionResult } from "@/features/cp/components/submission-result";
import type { ResultsPanelProps } from "@/types/cp";

// Fills its parent; the tab contents scroll. The verdict guide's floating button would cover the tables here, so the
// problem page hides it (contest-shell.css) and opens the guide from this header.
export function ResultsPanel({ report, recent, pending, timeLimitsMs }: ResultsPanelProps) {
  const { t } = useI18n();
  // The one being judged counts already; it drops out again if it is refused.
  const count = pending?.kind === "submit" ? pending.number : (recent[0]?.number ?? 0);
  const content = "min-h-0 overflow-y-auto p-4";

  return (
    <Card className="h-full gap-0 py-0">
      <Tabs defaultValue="result" className="min-h-0 flex-1 gap-0">
        <div className="flex items-center justify-between gap-2 border-b px-2.5 py-2">
          <TabsList className="max-md:h-11!">
            <TabsTrigger value="result" className="px-2.5">
              {t("cp.contest.panel.tab")}
            </TabsTrigger>
            <TabsTrigger value="history" className="px-2.5">
              {count > 0 ? t("cp.contest.panel.historyTabCount", { count }) : t("cp.contest.panel.historyTab")}
            </TabsTrigger>
          </TabsList>
          <Button
            variant="ghost"
            size="icon"
            className="text-muted-foreground max-md:size-11"
            aria-label={t("cp.guideButton")}
            title={t("cp.guideButton")}
            onClick={() => openVerdictGuide()}
          >
            <CircleQuestionMarkIcon />
          </Button>
        </div>

        <TabsContent value="result" className={content}>
          <div aria-live="polite" aria-busy={pending !== null}>
            {pending ? (
              <JudgingProgress key={pending.sentAt} request={pending} />
            ) : !report ? (
              <Empty>
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <InboxIcon />
                  </EmptyMedia>
                  <EmptyTitle>{t("cp.contest.panel.empty")}</EmptyTitle>
                  <EmptyDescription>{t("cp.contest.panel.emptyLead")}</EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : report.ok ? (
              <SubmissionResult report={report} recent={recent} timeLimitsMs={timeLimitsMs} />
            ) : (
              <RefusedNotice report={report} />
            )}
          </div>
        </TabsContent>

        <TabsContent value="history" className={content}>
          <SubmissionHistory recent={recent} />
        </TabsContent>
      </Tabs>
    </Card>
  );
}
