"use client";

import { useI18n } from "@/hooks/use-i18n";
import { formatDuration } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import type { WaitingFactsProps } from "@/types/cp";

// The chips and team line at the bottom of the waiting room's main card.
export function WaitingFacts({ round, durationSeconds, teamName, memberCount }: WaitingFactsProps) {
  const { t, lang } = useI18n();
  const facts = [
    t(`cp.waiting.facts.${round}.place`),
    durationSeconds ? formatDuration(durationSeconds, lang) : null,
    t(`cp.waiting.facts.${round}.problems`),
    t(`cp.waiting.facts.${round}.device`),
  ].filter((fact) => fact !== null);

  return (
    <div className="flex flex-col items-center gap-3">
      <ul className="flex flex-wrap justify-center gap-2">
        {facts.map((fact) => (
          <li key={fact}>
            <Badge variant="secondary">{fact}</Badge>
          </li>
        ))}
      </ul>
      {teamName && (
        <p className="text-muted-foreground text-xs">
          {t("cp.waiting.teamLabel")} <span className="text-foreground font-heading text-sm font-semibold">{teamName}</span>
          {memberCount ? ` · ${t(memberCount === 1 ? "cp.waiting.member" : "cp.waiting.members", { count: memberCount })}` : null}
        </p>
      )}
    </div>
  );
}
