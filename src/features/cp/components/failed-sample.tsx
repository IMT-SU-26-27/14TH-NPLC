"use client";

import { useI18n } from "@/hooks/use-i18n";
import type { FailedSampleProps } from "@/types/cp";

// A failed sample test in full: hidden tests never carry their data to the browser. The heading is only needed when
// more than one sample failed.
export function FailedSample({ test, heading }: FailedSampleProps) {
  const { t } = useI18n();
  const values = [
    { label: t("cp.contest.panel.input"), value: test.input },
    { label: t("cp.contest.panel.expected"), value: test.expectedOutput },
    { label: t("cp.contest.panel.yours"), value: test.stdout },
  ];
  const box = "bg-muted max-h-40 overflow-auto rounded-lg border p-2.5 font-mono text-xs whitespace-pre";
  return (
    <section className="space-y-2">
      {heading && <h4 className="font-sans text-sm font-medium">{t("cp.contest.panel.sampleHeading", { test: test.ordinal })}</h4>}
      <div className="grid gap-2 md:grid-cols-3">
        {values.map((item) => (
          <div key={item.label} className="min-w-0 space-y-1">
            <p className="text-muted-foreground text-xs">{item.label}</p>
            <pre className={box}>{item.value || " "}</pre>
          </div>
        ))}
      </div>
      {test.stderr && (
        <div className="space-y-1">
          <p className="text-muted-foreground text-xs">{t("cp.stderr")}</p>
          <pre className={`${box} text-destructive`}>{test.stderr}</pre>
        </div>
      )}
    </section>
  );
}
