import { Suspense } from "react";
import type { Metadata } from "next";
import { getT } from "@/lib/i18n/get-dictionary";
import { resolveLang } from "@/lib/i18n/server";
import { Skeleton } from "@/components/ui/skeleton";
import { NwAdminHeader } from "@/features/nusantara-war/components/nw-admin-header";
import { NwAdminSection } from "@/features/nusantara-war/components/nw-admin-section";
import type { LangPageProps } from "@/types/i18n";

export async function generateMetadata({ params }: LangPageProps): Promise<Metadata> {
  const t = getT(await resolveLang(params));
  return { title: t("nw.admin.title"), description: t("nw.admin.nav.lead.game") };
}

export default async function AdminNusantaraWarPage({ params }: LangPageProps) {
  const lang = await resolveLang(params);

  return (
    <div className="space-y-6">
      <NwAdminHeader lang={lang} current="game" />
      <Suspense fallback={<Skeleton className="h-96" />}>
        <NwAdminSection lang={lang} />
      </Suspense>
    </div>
  );
}
