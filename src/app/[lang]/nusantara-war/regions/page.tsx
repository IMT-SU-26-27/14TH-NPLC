import { Suspense } from "react";
import type { Metadata } from "next";
import { getT } from "@/lib/i18n/get-dictionary";
import { resolveLang } from "@/lib/i18n/server";
import { Skeleton } from "@/components/ui/skeleton";
import { NwCutLoadGuard } from "@/features/nusantara-war/components/nw-cut-load-guard";
import { NwWorldSection } from "@/features/nusantara-war/components/nw-world-section";
import type { LangPageProps } from "@/types/i18n";

export async function generateMetadata({ params }: LangPageProps): Promise<Metadata> {
  const t = getT(await resolveLang(params));
  return { title: t("nw.world.title"), description: t("nw.world.lead"), robots: { index: false } };
}

export default async function NusantaraWarRegionsPage({ params }: LangPageProps) {
  const lang = await resolveLang(params);

  return (
    <main className="mx-auto w-full max-w-xl flex-1 px-4 py-6">
      <NwCutLoadGuard />
      <Suspense fallback={<Skeleton className="h-[32rem]" />}>
        <NwWorldSection lang={lang} />
      </Suspense>
    </main>
  );
}
