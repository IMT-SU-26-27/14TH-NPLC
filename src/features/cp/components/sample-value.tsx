"use client";

import { CheckIcon, CopyIcon } from "lucide-react";
import { useCopyToClipboard } from "@/hooks/use-copy-to-clipboard";
import { useI18n } from "@/hooks/use-i18n";
import { Button } from "@/components/ui/button";
import type { SampleValueProps } from "@/types/cp";

// A sample's input or output with a copy button. Long lines scroll sideways: wrapping would look like extra lines.
export function SampleValue({ label, value }: SampleValueProps) {
  const { t } = useI18n();
  const { copied, copy } = useCopyToClipboard();
  return (
    <div className="min-w-0 space-y-1">
      <div className="flex items-center justify-between gap-1">
        <p className="text-muted-foreground text-xs">{label}</p>
        <Button variant="ghost" size="xs" className="max-md:h-9" aria-label={`${t("cp.contest.problem.copy")} ${label}`} onClick={() => void copy(value)}>
          {copied ? <CheckIcon /> : <CopyIcon />}
          {copied ? t("cp.contest.problem.copied") : t("cp.contest.problem.copy")}
        </Button>
      </div>
      <pre tabIndex={0} className="bg-muted focus-visible:ring-ring/50 overflow-x-auto rounded-lg border p-3 font-mono text-xs leading-relaxed whitespace-pre outline-none focus-visible:ring-3">
        {value || " "}
      </pre>
    </div>
  );
}
