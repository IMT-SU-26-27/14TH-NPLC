import { Suspense } from "react";
import type { Metadata } from "next";
import { getT } from "@/lib/i18n/get-dictionary";
import { resolveLang } from "@/lib/i18n/server";
import { Skeleton } from "@/components/ui/skeleton";
import { NwPostSection } from "@/features/nusantara-war/components/nw-post-section";
import type { NwPostPageProps } from "@/types/nusantara-war";

export async function generateMetadata({ params }: NwPostPageProps): Promise<Metadata> {
  const t = getT(await resolveLang(params));
  return { title: t("nw.lo.postTitle"), description: t("rally.lo.lead"), robots: { index: false } };
}

export default function NwPostPage({ params }: NwPostPageProps) {
  return (
    <main className="mx-auto w-full max-w-md flex-1 px-4 py-6">
      <Suspense fallback={<Skeleton className="h-[32rem]" />}>
        <NwPostSection params={params} />
      </Suspense>
    </main>
  );
}
