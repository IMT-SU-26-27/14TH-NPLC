"use client";

import { useI18n } from "@/hooks/use-i18n";
import { Badge } from "@/components/ui/badge";
import type { NwRoundStatusBadgeProps } from "@/types/nusantara-war";

const VARIANT = { pending: "outline", running: "default", paused: "secondary", time_up: "destructive", converted: "secondary" } as const;

export function NwRoundStatusBadge({ status }: NwRoundStatusBadgeProps) {
  const { t } = useI18n();
  return <Badge variant={VARIANT[status]}>{t(`nw.admin.round.status.${status}`)}</Badge>;
}
