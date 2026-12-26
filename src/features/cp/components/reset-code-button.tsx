"use client";

import { RotateCcwIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { useI18n } from "@/hooks/use-i18n";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import type { ResetCodeButtonProps } from "@/types/cp";

// Puts the starter code back, after asking: the draft cannot be recovered.
export function ResetCodeButton({ letter, language, compact, onReset }: ResetCodeButtonProps) {
  const { t } = useI18n();
  return (
    <AlertDialog>
      <AlertDialogTrigger
        render={<Button variant="ghost" className="max-md:size-11" aria-label={t("cp.contest.code.reset")} title={t("cp.contest.code.reset")} />}
      >
        <RotateCcwIcon />
        {/* Icon only when the toolbar is narrow, so Run and Submit stay on its line. */}
        <span className={cn("max-md:hidden @max-[28rem]/card-header:hidden", compact && "@max-[39rem]/card-header:hidden")}>{t("cp.contest.code.reset")}</span>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t("cp.contest.code.resetTitle")}</AlertDialogTitle>
          <AlertDialogDescription>
            {t("cp.contest.code.resetDescription", { letter: letter ?? "", language: t(`cp.contest.code.languages.${language}`) })}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t("cp.contest.code.cancel")}</AlertDialogCancel>
          <AlertDialogCancel variant="destructive" onClick={onReset}>
            {t("cp.contest.code.reset")}
          </AlertDialogCancel>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
