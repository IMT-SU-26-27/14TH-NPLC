"use client";

import { CircleXIcon, ClockIcon, SendIcon, TriangleAlertIcon } from "lucide-react";
import { INTL_LOCALE } from "@/lib/i18n/config";
import { useI18n } from "@/hooks/use-i18n";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ResultHeader } from "@/features/cp/components/result-header";
import { VerdictBadge } from "@/features/cp/components/verdict-badge";
import type { RefusedNoticeProps } from "@/types/cp";

// The team's own code broke a rule of the problem: what to do about it.
const REJECTED: Record<string, string> = {
  "cp.errors.emptyCode": "cp.contest.panel.refusedNote",
  "cp.errors.codeTooLong": "cp.contest.panel.rejectedSize",
  "cp.errors.codeExceedsProblemLimit": "cp.contest.panel.rejectedSize",
  "cp.errors.forbiddenPattern": "cp.contest.panel.rejectedPattern",
};
const BUSY = ["cp.errors.judgeUnavailable", "cp.errors.queueFull"];
// Nothing is known about the code in these: it may have been judged.
const UNCERTAIN = ["cp.errors.connectionLost", "errors.generic"];
// From here the judge gave up on the code itself; before that it could not be reached at all.
const GAVE_UP_MS = 100_000;

// Why a Run or Submit was not judged: too soon, too late, code the problem does not allow, or a judge that is busy.
export function RefusedNotice({ report, closed, cooldownSeconds, onSubmitAgain }: RefusedNoticeProps) {
  const { t, lang } = useI18n();
  const { request, message, params } = report;
  const isRun = request.kind === "run";
  const number = new Intl.NumberFormat(INTL_LOCALE[lang]);
  const text = t(
    message,
    params && Object.fromEntries(Object.entries(params).map(([key, value]) => [key, typeof value === "number" ? number.format(value) : value])),
  );
  const busy = BUSY.includes(message);
  const late = message === "cp.errors.timeUp";

  const header = (
    <ResultHeader
      title={
        busy && !isRun ? t("cp.contest.panel.submitHeading", { number: request.number }) : t(isRun ? "cp.contest.code.run" : "cp.contest.code.submit")
      }
      sentAt={new Date(request.sentAt).toISOString()}
      language={request.language}
    >
      {!UNCERTAIN.includes(message) && <VerdictBadge kind={isRun ? "runRefused" : late ? "lateRejected" : "notJudged"} />}
    </ResultHeader>
  );

  if (late) {
    return (
      <div className="space-y-3">
        {header}
        <Alert>
          <ClockIcon />
          <AlertTitle>{t("cp.contest.panel.lateTitle")}</AlertTitle>
          <AlertDescription>{t(isRun ? "cp.contest.panel.timeUpClosed" : "cp.contest.panel.lateLead")}</AlertDescription>
        </Alert>
        <p className="text-muted-foreground text-sm">{t("cp.contest.panel.lateNote")}</p>
      </div>
    );
  }
  if (message === "cp.errors.runCooldown") {
    return (
      <div className="space-y-3">
        {header}
        <Alert>
          <ClockIcon />
          <AlertTitle>{text}</AlertTitle>
          <AlertDescription>{t("cp.contest.panel.runCooldownLead", params)}</AlertDescription>
        </Alert>
        <p className="text-muted-foreground text-sm">{t("cp.contest.panel.runCooldownNote")}</p>
      </div>
    );
  }
  if (message === "cp.errors.cooldown" || message in REJECTED) {
    return (
      <div className="space-y-3">
        {header}
        <Alert>
          {message in REJECTED ? <CircleXIcon /> : <ClockIcon />}
          <AlertTitle>{text}</AlertTitle>
          <AlertDescription>{t(REJECTED[message] ?? "cp.contest.panel.refusedNote")}</AlertDescription>
        </Alert>
      </div>
    );
  }
  return (
    <div className="space-y-3">
      {header}
      <Alert className="border-warning-border [&>svg]:text-warning">
        <TriangleAlertIcon />
        <AlertTitle>{busy ? t("cp.contest.panel.busyTitle") : UNCERTAIN.includes(message) ? text : t("cp.contest.panel.failedTitle")}</AlertTitle>
        {!UNCERTAIN.includes(message) && (
          <AlertDescription>
            {message === "cp.errors.judgeUnavailable" && !isRun && report.waitedMs >= GAVE_UP_MS
              ? t("cp.contest.panel.busyLead", { number: request.number })
              : text}
          </AlertDescription>
        )}
      </Alert>
      {busy && !isRun && !closed && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <Button className="max-lg:h-11" onClick={onSubmitAgain}>
            <SendIcon />
            {t("cp.contest.panel.busyAgain")}
          </Button>
          <p className="text-muted-foreground text-xs">{t("cp.contest.panel.busyNoCooldown", { seconds: cooldownSeconds })}</p>
        </div>
      )}
    </div>
  );
}
