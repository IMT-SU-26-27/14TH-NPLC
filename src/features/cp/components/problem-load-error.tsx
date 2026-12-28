"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { RotateCwIcon, TriangleAlertIcon } from "lucide-react";
import { useI18n } from "@/hooks/use-i18n";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Spinner } from "@/components/ui/spinner";

// The database did not answer for the problem. The contest bar and its time stay on the page.
export function ProblemLoadError() {
  const { t } = useI18n();
  const router = useRouter();
  const [loading, startLoading] = useTransition();
  return (
    <div className="flex flex-1 items-center justify-center py-8">
      <Card className="w-full max-w-md py-0">
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon" className="bg-destructive-soft text-destructive">
              <TriangleAlertIcon />
            </EmptyMedia>
            <EmptyTitle>{t("cp.contest.problem.loadError")}</EmptyTitle>
            <EmptyDescription>{t("cp.contest.problem.loadErrorLead")}</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button className="max-lg:h-11" disabled={loading} onClick={() => startLoading(() => router.refresh())}>
              {loading ? <Spinner /> : <RotateCwIcon />}
              {t("cp.contest.problem.reload")}
            </Button>
          </EmptyContent>
        </Empty>
      </Card>
    </div>
  );
}
