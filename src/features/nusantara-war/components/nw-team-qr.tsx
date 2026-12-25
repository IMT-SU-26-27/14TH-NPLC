"use client";

import { QrCodeIcon } from "lucide-react";
import { useI18n } from "@/hooks/use-i18n";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import type { NwTeamQrProps } from "@/types/nusantara-war";

export function NwTeamQr({ code, svg }: NwTeamQrProps) {
  const { t } = useI18n();

  return (
    <Dialog>
      <DialogTrigger render={<Button className="h-12 w-full text-base" />}>
        <QrCodeIcon />
        {t("nw.team.showQr")}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader className="text-center">
          <DialogTitle className="font-mono text-4xl tracking-wider">{code}</DialogTitle>
          <DialogDescription>{t("nw.admin.cards.hint")}</DialogDescription>
        </DialogHeader>
        {/* Generated on the server from the team's own token. */}
        <div
          role="img"
          aria-label={t("nw.admin.cards.qr", { code })}
          className="mx-auto w-full max-w-72 bg-white p-2 [&_svg]:size-full"
          dangerouslySetInnerHTML={{ __html: svg }}
        />
      </DialogContent>
    </Dialog>
  );
}
