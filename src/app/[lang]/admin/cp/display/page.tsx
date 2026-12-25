import { Suspense } from "react";
import type { Metadata } from "next";
import { getT } from "@/lib/i18n/get-dictionary";
import { resolveLang } from "@/lib/i18n/server";
import { Skeleton } from "@/components/ui/skeleton";
import { ContestDisplaySection } from "@/features/cp/components/contest-display-section";
import type { LangPageProps } from "@/types/i18n";

export async function generateMetadata({ params }: LangPageProps): Promise<Metadata> {
  const t = getT(await resolveLang(params));
  return { title: t("cp.contest.board.title"), description: t("cp.title"), robots: { index: false } };
}

export default async function AdminCpDisplayPage({ params }: LangPageProps) {
  const lang = await resolveLang(params);
  return (
    <Suspense fallback={<Skeleton className="fixed inset-0 z-50 rounded-none" />}>
      <ContestDisplaySection lang={lang} />
    </Suspense>
  );
}
