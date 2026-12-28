import { NewspaperIcon } from "lucide-react";
import { getT } from "@/lib/i18n/get-dictionary";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Markdown } from "@/components/shared/markdown";
import type { NwMyTeamProps } from "@/types/nusantara-war";

export function NwTeamNews({ team, lang }: NwMyTeamProps) {
  const t = getT(lang);

  if (team.news.length === 0) {
    return (
      <Empty className="border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <NewspaperIcon />
          </EmptyMedia>
          <EmptyTitle>{t("nw.news.emptyTitle")}</EmptyTitle>
          <EmptyDescription>{t("nw.news.emptyDescription")}</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  return (
    <div className="space-y-4">
      {team.news.map((news) => (
        <Card key={news.round}>
          <CardHeader>
            <CardTitle className="text-lg wrap-anywhere">{news.title}</CardTitle>
            <CardDescription>{t("nw.admin.news.round", { round: news.round })}</CardDescription>
          </CardHeader>
          {news.body && (
            <CardContent>
              <Markdown>{news.body}</Markdown>
            </CardContent>
          )}
        </Card>
      ))}
    </div>
  );
}
