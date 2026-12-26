"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { setNwBooth } from "@/lib/actions/admin-nusantara-war";
import { NW_BOOTHS } from "@/lib/validations/nusantara-war";
import { useI18n } from "@/hooks/use-i18n";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { NwBoothsCardProps } from "@/types/nusantara-war";

// Which booth serves in which round. Every booth is open unless closed here.
export function NwBoothsCard({ rounds, closedBooths }: NwBoothsCardProps) {
  const { t } = useI18n();
  const [pending, startTransition] = useTransition();
  const closed = new Set(closedBooths.map((b) => `${b.booth}:${b.round}`));

  function toggle(booth: string, round: number, open: boolean) {
    startTransition(async () => {
      const result = await setNwBooth(booth, round, open).catch(() => ({ ok: false as const, message: "errors.generic", params: undefined }));
      if (!result.ok) toast.error(t(result.message, result.params));
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("nw.admin.booths.title")}</CardTitle>
        <CardDescription>{t("nw.admin.booths.lead")}</CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("nw.admin.booths.booth")}</TableHead>
              {rounds.map((r) => (
                <TableHead key={r.number} className="text-center">
                  {t("nw.admin.booths.round", { round: r.number })}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {NW_BOOTHS.map((booth) => (
              <TableRow key={booth}>
                <TableCell className="font-medium">{t(`nw.booth.${booth}`)}</TableCell>
                {rounds.map((r) => {
                  const open = !closed.has(`${booth}:${r.number}`);
                  return (
                    <TableCell key={r.number} className="text-center">
                      <Switch
                        checked={open}
                        disabled={pending}
                        onCheckedChange={(next) => toggle(booth, r.number, next)}
                        aria-label={t("nw.admin.booths.toggle", { booth: t(`nw.booth.${booth}`), round: r.number })}
                      />
                    </TableCell>
                  );
                })}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
