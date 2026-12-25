"use client";

import { useState } from "react";
import { useI18n } from "@/hooks/use-i18n";
import { useReadMark } from "@/hooks/use-read-mark";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { NwNotifications } from "@/features/nusantara-war/components/nw-notifications";
import type { NwTeamTabsProps } from "@/types/nusantara-war";

export function NwTeamTabs({ registrationId, notifications, assets, news }: NwTeamTabsProps) {
  const { t } = useI18n();
  const [tab, setTab] = useState("assets");
  const [mark, markRead] = useReadMark(`nw-read-${registrationId}`);
  const unread = tab === "notifications" ? 0 : notifications.filter((n) => n.id > mark).length;

  function change(next: string) {
    // On the way in and on the way out: messages that arrived while the list was open have been read too.
    if (notifications.length > 0 && (next === "notifications" || tab === "notifications")) markRead(notifications[0].id);
    setTab(next);
  }

  return (
    <Tabs value={tab} onValueChange={(value) => change(String(value))} className="gap-4">
      <TabsList className="h-11! w-full">
        <TabsTrigger value="assets">{t("nw.team.assets")}</TabsTrigger>
        <TabsTrigger value="notifications">
          {t("nw.team.notifications")}
          {unread > 0 && <Badge aria-label={t("nw.team.unread", { count: unread })}>{unread}</Badge>}
        </TabsTrigger>
        <TabsTrigger value="news">{t("nw.booth.news")}</TabsTrigger>
      </TabsList>
      <TabsContent value="assets">{assets}</TabsContent>
      <TabsContent value="notifications">
        <NwNotifications notifications={notifications} />
      </TabsContent>
      <TabsContent value="news">{news}</TabsContent>
    </Tabs>
  );
}
