"use client";

import { ClockIcon, OctagonXIcon, TriangleAlertIcon } from "lucide-react";
import { useI18n } from "@/hooks/use-i18n";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import type { RefusedNoticeProps } from "@/types/cp";

const WAIT = ["cp.errors.runCooldown", "cp.errors.cooldown"];
// The team's own code broke a rule of the problem.
const REJECTED = ["cp.errors.emptyCode", "cp.errors.codeTooLong", "cp.errors.codeExceedsProblemLimit", "cp.errors.forbiddenPattern"];
// Nothing is known about the code in these: it may have been judged.
const UNCERTAIN = ["cp.errors.connectionLost", "errors.generic"];

// Why a Run or Submit was not judged: too soon, code the problem does not allow, or the judge or contest is closed.
export function RefusedNotice({ report }: RefusedNoticeProps) {
  const { t } = useI18n();
  const message = t(report.message, report.params);

  if (WAIT.includes(report.message)) {
    return (
      <Alert>
        <ClockIcon />
        <AlertTitle>{message}</AlertTitle>
        <AlertDescription>{t("cp.contest.panel.refusedNote")}</AlertDescription>
      </Alert>
    );
  }
  if (REJECTED.includes(report.message)) {
    return (
      <Alert variant="destructive">
        <OctagonXIcon />
        <AlertTitle>{t("cp.contest.panel.refusedTitle")}</AlertTitle>
        <AlertDescription>
          {message}. {t("cp.contest.panel.refusedNote")}
        </AlertDescription>
      </Alert>
    );
  }
  return (
    <Alert className="border-warning-border [&>svg]:text-warning">
      <TriangleAlertIcon />
      <AlertTitle>{UNCERTAIN.includes(report.message) ? message : t("cp.contest.panel.failedTitle")}</AlertTitle>
      {!UNCERTAIN.includes(report.message) && <AlertDescription>{message}</AlertDescription>}
    </Alert>
  );
}
