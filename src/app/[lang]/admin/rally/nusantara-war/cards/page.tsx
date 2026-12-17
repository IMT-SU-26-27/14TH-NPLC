import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeftIcon } from "lucide-react";
import { localePath } from "@/lib/i18n/config";
import { getT } from "@/lib/i18n/get-dictionary";
import { resolveLang } from "@/lib/i18n/server";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { NwPrintButton } from "@/features/nusantara-war/components/nw-print-button";
import { NwTeamCardsSection } from "@/features/nusantara-war/components/nw-team-cards-section";
import type { LangPageProps } from "@/types/i18n";

export async function generateMetadata({ params }: LangPageProps): Promise<Metadata> {
  const t = getT(await resolveLang(params));
  return { title: t("nw.admin.cards.title"), description: t("nw.admin.cards.lead") };
}

export default async function AdminNusantaraWarCardsPage({ params }: LangPageProps) {
  const lang = await resolveLang(params);
  const t = getT(lang);

  return (
    <div className="space-y-6">
      <Link
        href={localePath(lang, "/admin/rally/nusantara-war")}
        className={buttonVariants({ variant: "ghost", size: "sm", className: "-ml-2 print:hidden" })}
      >
        <ArrowLeftIcon />
        {t("nw.admin.title")}
      </Link>
      <div className="flex flex-wrap items-end justify-between gap-4 print:hidden">
        <div className="space-y-1">
          <h1 className="font-heading text-2xl font-semibold tracking-tight">{t("nw.admin.cards.title")}</h1>
          <p className="text-muted-foreground">{t("nw.admin.cards.lead")}</p>
        </div>
        <NwPrintButton />
      </div>
      <Suspense fallback={<Skeleton className="h-96" />}>
        <NwTeamCardsSection lang={lang} />
      </Suspense>
    </div>
  );
}
