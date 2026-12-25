import { Suspense } from "react";
import type { Metadata } from "next";
import { getT } from "@/lib/i18n/get-dictionary";
import { resolveLang } from "@/lib/i18n/server";
import { Skeleton } from "@/components/ui/skeleton";
import { NwAdminHeader } from "@/features/nusantara-war/components/nw-admin-header";
import { NwContentSection } from "@/features/nusantara-war/components/nw-content-section";
import type { LangPageProps } from "@/types/i18n";

export async function generateMetadata({ params }: LangPageProps): Promise<Metadata> {
  const t = getT(await resolveLang(params));
  return { title: `${t("nw.admin.nav.content")} · ${t("nw.admin.title")}`, description: t("nw.admin.nav.lead.content") };
}

export default async function AdminNwContentPage({ params }: LangPageProps) {
  const lang = await resolveLang(params);

  return (
    <div className="space-y-6">
      <NwAdminHeader lang={lang} current="content" />
      <Suspense fallback={<Skeleton className="h-96" />}>
        <NwContentSection lang={lang} />
      </Suspense>
    </div>
  );
}
