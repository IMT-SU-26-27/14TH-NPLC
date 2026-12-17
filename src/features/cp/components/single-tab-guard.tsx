"use client";

import Link from "next/link";
import { AppWindowIcon } from "lucide-react";
import { useI18n } from "@/hooks/use-i18n";
import { useSingleTab } from "@/hooks/use-single-tab";
import { localePath } from "@/lib/i18n/config";
import { Button, buttonVariants } from "@/components/ui/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import type { SingleTabGuardProps } from "@/types/team-device";

// Shown instead of the contest pages in every tab but the active one. The page, the device lock and the
// leave-the-page monitor unmount here, so a blocked tab neither holds the team nor logs leaves of its own.
export function SingleTabGuard({ children }: SingleTabGuardProps) {
  const { t, lang } = useI18n();
  const { blocked, takeOver } = useSingleTab();

  if (!blocked) return children;

  return (
    <main className="flex flex-1 items-center justify-center px-4 py-12">
      <Empty className="bg-card ring-foreground/10 w-full max-w-md flex-none rounded-xl ring-1">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <AppWindowIcon />
          </EmptyMedia>
          <div role="status" aria-live="polite" className="space-y-2">
            <EmptyTitle>
              <h1 className="font-heading text-lg font-semibold">{t("cp.tab.blockedTitle")}</h1>
            </EmptyTitle>
            <EmptyDescription>{t("cp.tab.blockedLead")}</EmptyDescription>
          </div>
        </EmptyHeader>
        <EmptyContent className="gap-4">
          <Button className="w-full" onClick={takeOver}>
            {t("cp.tab.useHere")}
          </Button>
          <Link href={localePath(lang, "/dashboard")} className={buttonVariants({ variant: "ghost", size: "sm" })}>
            {t("cp.device.dashboard")}
          </Link>
        </EmptyContent>
      </Empty>
    </main>
  );
}
