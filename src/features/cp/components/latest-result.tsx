"use client";

import { InboxIcon } from "lucide-react";
import { useI18n } from "@/hooks/use-i18n";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { JudgingProgress } from "@/features/cp/components/judging-progress";
import { RefusedNotice } from "@/features/cp/components/refused-notice";
import { SubmissionResult } from "@/features/cp/components/submission-result";
import type { ResultsPanelProps } from "@/types/cp";

// The last Run or Submit: being judged, judged or refused. Announced to screen readers when it changes.
export function LatestResult({ report, recent, pending, timeLimitsMs }: ResultsPanelProps) {
  const { t } = useI18n();
  return (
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
  );
}
