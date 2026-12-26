"use client";

import { CircleQuestionMarkIcon } from "lucide-react";
import { openVerdictGuide } from "@/lib/cp/verdict-guide";
import { useI18n } from "@/hooks/use-i18n";
import { Button } from "@/components/ui/button";

// Opens the verdict guide from the problem page, where its floating button is hidden (contest-shell.css): it would
// cover the tables.
export function VerdictGuideButton() {
  const { t } = useI18n();
  return (
    <Button
      variant="ghost"
      size="icon"
      className="text-muted-foreground max-lg:size-11"
      aria-label={t("cp.guideButton")}
      title={t("cp.guideButton")}
      onClick={() => openVerdictGuide()}
    >
      <CircleQuestionMarkIcon />
    </Button>
  );
}
