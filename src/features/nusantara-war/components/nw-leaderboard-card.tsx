"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { setNwLeaderboard } from "@/lib/actions/admin-nusantara-war";
import { useI18n } from "@/hooks/use-i18n";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { NwLeaderboardCardProps } from "@/types/nusantara-war";

const MODES = ["auto", "open", "closed"] as const;

export function NwLeaderboardCard({ mode, freezeMin }: NwLeaderboardCardProps) {
  const { t } = useI18n();
  const [pending, startTransition] = useTransition();

  function change(next: string) {
    startTransition(async () => {
      const result = await setNwLeaderboard(next).catch(() => ({ ok: false as const, message: "errors.generic", params: undefined }));
      if (result.ok) toast.success(t("nw.admin.board.saved"));
      else toast.error(t(result.message, result.params));
    });
  }

  return (
    <Card>
      <CardHeader className="max-sm:grid-cols-1">
        <CardTitle>{t("nw.admin.board.title")}</CardTitle>
        <CardDescription>{t(`nw.admin.board.hint.${mode}`, { minutes: freezeMin })}</CardDescription>
        <CardAction className="max-sm:col-start-1 max-sm:row-start-3 max-sm:justify-self-start">
          <div role="group" aria-label={t("nw.admin.board.title")} className="flex gap-2">
            {MODES.map((value) => (
              <Button key={value} variant={value === mode ? "default" : "outline"} aria-pressed={value === mode} disabled={pending} onClick={() => change(value)}>
                {t(`nw.admin.board.${value}`)}
              </Button>
            ))}
          </div>
        </CardAction>
      </CardHeader>
    </Card>
  );
}
