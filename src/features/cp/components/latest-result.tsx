"use client";

import { FileCodeIcon } from "lucide-react";
import { useI18n } from "@/hooks/use-i18n";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { ClosedNotice } from "@/features/cp/components/closed-notice";
import { JudgingProgress } from "@/features/cp/components/judging-progress";
import { RefusedNotice } from "@/features/cp/components/refused-notice";
import { SubmissionResult } from "@/features/cp/components/submission-result";
import type { ResultsPanelProps } from "@/types/cp";

// The last Run or Submit: being judged, judged or refused. Announced to screen readers when it changes.
export function LatestResult({ report, recent, pending, limits, bestPoints, closed, cooldownSeconds, onSubmitAgain }: ResultsPanelProps) {
  const { t } = useI18n();
  if (closed === "disqualified") return <ClosedNotice closed={closed} />;
  // A result that came in after the end, or a request refused for being late, already says that time is up.
  const explained = !pending && report !== null && (report.ok ? report.afterEnd : report.message === "cp.errors.timeUp");
  return (
    <div aria-live="polite" aria-busy={pending !== null} className="space-y-3">
      {closed && !explained && <ClosedNotice closed={closed} short={pending !== null} />}
      {pending ? (
        <JudgingProgress key={pending.sentAt} request={pending} closed={closed !== null} />
      ) : report?.ok ? (
        <SubmissionResult report={report} recent={recent} limits={limits} bestPoints={bestPoints} />
      ) : report ? (
        <RefusedNotice report={report} closed={closed !== null} cooldownSeconds={cooldownSeconds} onSubmitAgain={onSubmitAgain} />
      ) : (
        !closed && (
          <Empty className="py-0">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <FileCodeIcon />
              </EmptyMedia>
              <EmptyTitle>{t("cp.contest.panel.empty")}</EmptyTitle>
              <EmptyDescription>{t("cp.contest.panel.emptyLead")}</EmptyDescription>
            </EmptyHeader>
          </Empty>
        )
      )}
    </div>
  );
}
