"use client";

import Link from "next/link";
import { AppWindowIcon } from "lucide-react";
import { useI18n } from "@/hooks/use-i18n";
import { useSingleTab } from "@/hooks/use-single-tab";
import { localePath } from "@/lib/i18n/config";
import { cn } from "@/lib/utils";
import { Button, buttonVariants } from "@/components/ui/button";
import { DeviceGate } from "@/components/shared/device-gate";
import type { SingleTabGuardProps } from "@/types/team-device";

// Shown instead of the contest pages in every tab but the active one. The page, the device lock and the
// leave-the-page monitor unmount here, so a blocked tab neither holds the team nor logs leaves of its own.
export function SingleTabGuard({ bar, children }: SingleTabGuardProps) {
  const { t, lang } = useI18n();
  const { blocked, takeOver } = useSingleTab();

  if (!blocked) return children;

  return (
    <DeviceGate
      competitionType="competitive_programming"
      bar={bar}
      icon={<AppWindowIcon />}
      title={t("cp.tab.blockedTitle")}
      lead={t("cp.tab.blockedLead")}
      hint={t("cp.tab.codeHint")}
      actions={
        <>
          <Button size="lg" className="h-11 px-4 sm:h-9" onClick={takeOver}>
            {t("cp.tab.useHere")}
          </Button>
          <Link href={localePath(lang, "/dashboard")} className={cn(buttonVariants({ variant: "outline", size: "lg" }), "bg-card h-11 px-4 sm:h-9")}>
            {t("cp.device.dashboard")}
          </Link>
        </>
      }
    />
  );
}
