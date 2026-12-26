"use client";

import { cn } from "@/lib/utils";
import { Alert, AlertDescription } from "@/components/ui/alert";
import type { ContestNoticeProps } from "@/types/cp";

const TONE = {
  default: "",
  warning: "border-warning-border *:[svg]:text-warning",
  destructive: "border-destructive/40 *:[svg]:text-destructive",
};

// One line in the slot beside the problem switcher: a bold lead, the detail and at most one action. Never a dialog.
// quiet: it holds a countdown, which a screen reader would otherwise read every second.
export function ContestNotice({ tone, icon, lead, action, quiet = false, children }: ContestNoticeProps) {
  return (
    <Alert role={quiet ? "group" : "alert"} className={cn("flex items-center gap-2.5 px-3 py-1 *:[svg]:shrink-0 *:[svg]:translate-y-0", TONE[tone])}>
      {icon}
      <AlertDescription className={cn("min-w-0 flex-1 py-1 text-xs min-[90rem]:text-sm", tone === "destructive" ? "text-destructive" : "text-foreground")}>
        <strong className="font-semibold">{lead}</strong> {children}
      </AlertDescription>
      {action}
    </Alert>
  );
}
