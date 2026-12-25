import { Suspense } from "react";
import type { Metadata } from "next";
import { getT } from "@/lib/i18n/get-dictionary";
import { resolveLang } from "@/lib/i18n/server";
import { Skeleton } from "@/components/ui/skeleton";
import { NwBoothSection } from "@/features/nusantara-war/components/nw-booth-section";
import type { NwBoothPageProps } from "@/types/nusantara-war";

export async function generateMetadata({ params }: NwBoothPageProps): Promise<Metadata> {
  const t = getT(await resolveLang(params));
  return { title: t("nw.lo.boothTitle"), description: t("rally.lo.lead"), robots: { index: false } };
}

export default function NwBoothPage({ params }: NwBoothPageProps) {
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">
      <Suspense fallback={<Skeleton className="h-[32rem]" />}>
        <NwBoothSection params={params} />
      </Suspense>
    </main>
  );
}
