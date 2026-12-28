import { Suspense } from "react";
import type { Metadata } from "next";
import { getT } from "@/lib/i18n/get-dictionary";
import { resolveLang } from "@/lib/i18n/server";
import { Skeleton } from "@/components/ui/skeleton";
import { NwCutLoadGuard } from "@/features/nusantara-war/components/nw-cut-load-guard";
import { NwRegionsDisplaySection } from "@/features/nusantara-war/components/nw-regions-display-section";
import type { LangPageProps } from "@/types/i18n";

export async function generateMetadata({ params }: LangPageProps): Promise<Metadata> {
  const t = getT(await resolveLang(params));
  return { title: t("nw.admin.nav.regions"), description: t("nw.admin.title"), robots: { index: false } };
}

export default function AdminNwRegionsPage() {
  return (
    <>
      <NwCutLoadGuard />
      <Suspense fallback={<Skeleton className="fixed inset-0 z-50 rounded-none" />}>
        <NwRegionsDisplaySection />
      </Suspense>
    </>
  );
}
