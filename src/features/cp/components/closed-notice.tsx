"use client";

import { BanIcon, ClockIcon } from "lucide-react";
import { useI18n } from "@/hooks/use-i18n";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import type { ClosedNoticeProps } from "@/types/cp";

// Why Run and Submit are closed. short: the submission still being judged below explains the rest.
export function ClosedNotice({ closed, short = false }: ClosedNoticeProps) {
  const { t } = useI18n();
  if (closed === "disqualified") {
    return (
      <Alert variant="destructive" className="border-destructive/40">
        <BanIcon />
        <AlertTitle>{t("cp.contest.panel.disqualifiedTitle")}</AlertTitle>
        <AlertDescription>{t("cp.contest.panel.disqualifiedLead")}</AlertDescription>
      </Alert>
    );
  }
  return (
    <Alert>
      <ClockIcon />
      <AlertTitle>{t(short ? "cp.contest.panel.timeUpTitle" : "cp.contest.panel.timeUpFullTitle")}</AlertTitle>
      <AlertDescription>{t(short ? "cp.contest.panel.timeUpClosed" : "cp.contest.panel.timeUpLead")}</AlertDescription>
    </Alert>
  );
}
