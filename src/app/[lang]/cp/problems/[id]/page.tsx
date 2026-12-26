import { Suspense } from "react";
import type { Metadata } from "next";
import { getT } from "@/lib/i18n/get-dictionary";
import { resolveLang } from "@/lib/i18n/server";
import { Skeleton } from "@/components/ui/skeleton";
import { ContestShellSkeleton } from "@/features/cp/components/contest-shell-skeleton";
import { ContestProblem } from "@/features/cp/components/cp-sections";
import type { CpProblemPageProps } from "@/types/cp";

export async function generateMetadata({ params }: CpProblemPageProps): Promise<Metadata> {
  const t = getT(await resolveLang(params));
  return { title: t("cp.statement"), description: t("cp.title"), robots: { index: false } };
}

export default function ProblemPage({ params }: CpProblemPageProps) {
  return (
    <Suspense
      fallback={
        <ContestShellSkeleton wide>
          <Skeleton className="h-8 max-w-md" />
          <Skeleton className="h-[40rem]" />
        </ContestShellSkeleton>
      }
    >
      <ContestProblem params={params} />
    </Suspense>
  );
}
