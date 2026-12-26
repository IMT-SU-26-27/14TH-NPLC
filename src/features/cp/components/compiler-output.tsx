"use client";

import { CircleXIcon, TriangleAlertIcon } from "lucide-react";
import { useI18n } from "@/hooks/use-i18n";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import type { CompilerOutputProps } from "@/types/cp";

// What the compiler wrote: red when the build failed, amber when it only warned (gcc warns even when the build works).
export function CompilerOutput({ output, failed }: CompilerOutputProps) {
  const { t } = useI18n();
  return (
    <Alert className={failed ? "[&>svg]:text-destructive" : "border-warning-border [&>svg]:text-warning"}>
      {failed ? <CircleXIcon /> : <TriangleAlertIcon />}
      <AlertTitle className={failed ? "text-destructive" : "text-warning"}>{t(failed ? "cp.compileOutput" : "cp.compileWarnings")}</AlertTitle>
      <AlertDescription className="min-w-0 space-y-2">
        {!failed && <p>{t("cp.compileWarningsHint")}</p>}
        <pre className="bg-muted text-foreground max-h-48 overflow-auto rounded-lg p-3 font-mono text-xs whitespace-pre">{output}</pre>
      </AlertDescription>
    </Alert>
  );
}
