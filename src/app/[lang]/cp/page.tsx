import { Suspense } from "react";
import type { Metadata } from "next";
import { getT } from "@/lib/i18n/get-dictionary";
import { resolveLang } from "@/lib/i18n/server";
import { Skeleton } from "@/components/ui/skeleton";
import { ContestShellSkeleton } from "@/features/cp/components/contest-shell-skeleton";
import { ContestHome } from "@/features/cp/components/cp-sections";
import type { LangPageProps } from "@/types/i18n";

export async function generateMetadata({ params }: LangPageProps): Promise<Metadata> {
  const t = getT(await resolveLang(params));
  return { title: t("cp.title"), description: t("cp.title"), robots: { index: false } };
}

export default async function Page({ params }: LangPageProps) {
  const lang = await resolveLang(params);

  return (
    <Suspense
      fallback={
        <ContestShellSkeleton>
          <Skeleton className="h-14 max-w-md" />
          <Skeleton className="h-44 lg:h-24" />
          <Skeleton className="h-96" />
        </ContestShellSkeleton>
      }
    >
      <ContestHome lang={lang} />
    </Suspense>
  );
}
