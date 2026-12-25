import { Suspense } from "react";
import type { Metadata } from "next";
import { getT } from "@/lib/i18n/get-dictionary";
import { resolveLang } from "@/lib/i18n/server";
import { Skeleton } from "@/components/ui/skeleton";
import { NwAdminHeader } from "@/features/nusantara-war/components/nw-admin-header";
import { NwCorrectionsSection } from "@/features/nusantara-war/components/nw-corrections-section";
import type { LangPageProps } from "@/types/i18n";

export async function generateMetadata({ params }: LangPageProps): Promise<Metadata> {
  const t = getT(await resolveLang(params));
  return { title: `${t("nw.admin.nav.corrections")} · ${t("nw.admin.title")}`, description: t("nw.admin.nav.lead.corrections") };
}

export default async function AdminNwCorrectionsPage({ params }: LangPageProps) {
  const lang = await resolveLang(params);

  return (
    <div className="space-y-6">
      <NwAdminHeader lang={lang} current="corrections" />
      <Suspense fallback={<Skeleton className="h-96" />}>
        <NwCorrectionsSection lang={lang} />
      </Suspense>
    </div>
  );
}
