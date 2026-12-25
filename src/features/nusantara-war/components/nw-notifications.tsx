"use client";

import { BellIcon } from "lucide-react";
import { formatTimestamp } from "@/lib/format";
import { nwNotificationText } from "@/lib/nusantara-war/notification-text";
import { useI18n } from "@/hooks/use-i18n";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import type { NwNotificationsProps } from "@/types/nusantara-war";

export function NwNotifications({ notifications }: NwNotificationsProps) {
  const { t, lang } = useI18n();

  if (notifications.length === 0) {
    return (
      <Empty className="border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <BellIcon />
          </EmptyMedia>
          <EmptyTitle>{t("nw.notification.emptyTitle")}</EmptyTitle>
          <EmptyDescription>{t("nw.notification.emptyDescription")}</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  return (
    <ul className="bg-card divide-y rounded-xl border">
      {notifications.map((n) => (
        <li key={n.id} className="space-y-1 px-4 py-3">
          <p className="text-pretty break-words">{nwNotificationText(n, t)}</p>
          <p className="text-muted-foreground text-xs">{formatTimestamp(n.created_at, lang)}</p>
        </li>
      ))}
    </ul>
  );
}
