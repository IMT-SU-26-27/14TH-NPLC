import { requireAdmin } from "@/lib/data/auth";
import { getNwAdminContent } from "@/lib/data/nusantara-war";
import { getT } from "@/lib/i18n/get-dictionary";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { NwAssetsCard } from "@/features/nusantara-war/components/nw-assets-card";
import { NwItemsCard } from "@/features/nusantara-war/components/nw-items-card";
import { NwNewsForm } from "@/features/nusantara-war/components/nw-news-form";
import type { LangProps } from "@/types/i18n";

export async function NwContentSection({ lang }: LangProps) {
  const t = getT(lang);
  await requireAdmin();
  const { items, assets, news, rounds } = await getNwAdminContent();

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>{t("nw.booth.news")}</CardTitle>
          <CardDescription>{t("nw.admin.news.lead")}</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-x-8 gap-y-10 lg:grid-cols-2">
          {rounds.map((round) => (
            <NwNewsForm key={round.number} round={round.number} news={news.find((n) => n.round === round.number)} />
          ))}
        </CardContent>
      </Card>
      <NwItemsCard items={items} lang={lang} />
      <NwAssetsCard assets={assets} lang={lang} />
    </div>
  );
}
