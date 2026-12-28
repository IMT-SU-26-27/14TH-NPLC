"use client";

import { formatWibClock } from "@/lib/format";
import { useI18n } from "@/hooks/use-i18n";
import type { ResultHeaderProps } from "@/types/cp";

// Top of every result: "Submit #3", when it was sent and in which language, with the verdict on the right.
export function ResultHeader({ title, sentAt, language, children }: ResultHeaderProps) {
  const { t, lang } = useI18n();
  return (
    <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1.5">
      <div>
        <h3 className="font-heading font-semibold">{title}</h3>
        <p className="text-muted-foreground font-mono text-xs">
          {t("cp.contest.panel.meta", { time: formatWibClock(sentAt, lang), language: t(`cp.contest.code.languages.${language}`) })}
        </p>
      </div>
      <div className="flex items-center gap-2">{children}</div>
    </div>
  );
}
