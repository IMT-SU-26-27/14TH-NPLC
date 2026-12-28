import Link from "next/link";
import { ArrowLeftIcon } from "lucide-react";
import { localePath } from "@/lib/i18n/config";
import { cn } from "@/lib/utils";
import { getT } from "@/lib/i18n/get-dictionary";
import { buttonVariants } from "@/components/ui/button";
import { RefreshButton } from "@/components/shared/refresh-button";
import type { NwAdminHeaderProps } from "@/types/nusantara-war";

const BASE = "/admin/rally/nusantara-war";
const PAGES = [
  ["game", BASE],
  ["events", `${BASE}/events`],
  ["content", `${BASE}/content`],
  ["corrections", `${BASE}/corrections`],
] as const;
const SCREENS = [
  ["monitor", `${BASE}/monitor`],
  ["regions", `${BASE}/regions`],
] as const;

export function NwAdminHeader({ lang, current }: NwAdminHeaderProps) {
  const t = getT(lang);

  return (
    <div className="space-y-4">
      <Link prefetch={false} href={localePath(lang, "/admin/rally")} className={buttonVariants({ variant: "ghost", size: "sm", className: "-ml-2" })}>
        <ArrowLeftIcon />
        {t("rally.admin.title")}
      </Link>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-heading text-2xl font-semibold tracking-tight">{t("nw.admin.title")}</h1>
          <p className="text-muted-foreground">{t(`nw.admin.nav.lead.${current}`)}</p>
        </div>
        <RefreshButton />
      </div>
      <nav aria-label={t("nw.admin.title")} className="flex flex-wrap items-center gap-1 border-b pb-3">
        {PAGES.map(([key, path]) => (
          <Link
            key={key}
            prefetch={false}
            href={localePath(lang, path)}
            aria-current={key === current ? "page" : undefined}
            className={buttonVariants({ variant: key === current ? "secondary" : "ghost", size: "sm" })}
          >
            {t(`nw.admin.nav.${key}`)}
          </Link>
        ))}
        <span className="flex flex-wrap gap-1 sm:ml-auto">
          {SCREENS.map(([key, path]) => (
            <a key={key} href={localePath(lang, path)} target="_blank" rel="noreferrer" className={cn(buttonVariants({ variant: "outline", size: "sm" }))}>
              {t(`nw.admin.nav.${key}`)}
            </a>
          ))}
        </span>
      </nav>
    </div>
  );
}
