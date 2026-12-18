import { Suspense } from "react";
import type { Metadata } from "next";
import { getT } from "@/lib/i18n/get-dictionary";
import { resolveLang } from "@/lib/i18n/server";
import { Skeleton } from "@/components/ui/skeleton";
import { AdminProblemPreviewSection } from "@/features/cp/components/admin-cp-sections";
import type { AdminProblemPreviewPageProps } from "@/types/cp";

export async function generateMetadata({ params }: AdminProblemPreviewPageProps): Promise<Metadata> {
  const t = getT(await resolveLang(params));
  return { title: t("admin.cp.previewProblem"), description: t("admin.cp.previewLead") };
}

export default function AdminProblemPreviewPage({ params }: AdminProblemPreviewPageProps) {
  return (
    <Suspense fallback={<Skeleton className="h-[36rem]" />}>
      <AdminProblemPreviewSection params={params} />
    </Suspense>
  );
}
