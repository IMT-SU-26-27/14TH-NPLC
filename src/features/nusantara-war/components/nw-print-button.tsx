"use client";

import { PrinterIcon } from "lucide-react";
import { useI18n } from "@/hooks/use-i18n";
import { Button } from "@/components/ui/button";

export function NwPrintButton() {
  const { t } = useI18n();
  return (
    <Button className="print:hidden" onClick={() => window.print()}>
      <PrinterIcon />
      {t("nw.admin.cards.print")}
    </Button>
  );
}
