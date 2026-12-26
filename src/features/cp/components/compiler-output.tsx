"use client";

import { TriangleAlertIcon } from "lucide-react";
import { useI18n } from "@/hooks/use-i18n";
import type { CompilerOutputProps } from "@/types/cp";

// What the compiler wrote. When it only warned (gcc warns even when the build works), an amber heading says the code
// still ran; a failed build is already named by the box above.
export function CompilerOutput({ output, failed }: CompilerOutputProps) {
  const { t } = useI18n();
  return (
    <section className="space-y-1.5">
      {!failed && (
        <div>
          <h4 className="text-warning flex items-center gap-1.5 font-sans text-sm font-medium">
            <TriangleAlertIcon aria-hidden className="size-4" />
            {t("cp.compileWarnings")}
          </h4>
          <p className="text-muted-foreground text-xs">{t("cp.compileWarningsHint")}</p>
        </div>
      )}
      <pre aria-label={t("cp.compileOutput")} tabIndex={0} className="bg-muted focus-visible:ring-ring/50 max-h-48 overflow-auto rounded-lg border p-3 font-mono text-xs whitespace-pre outline-none focus-visible:ring-3">
        {output}
      </pre>
    </section>
  );
}
