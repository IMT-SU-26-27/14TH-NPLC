import Link from "next/link";
import { redirect } from "next/navigation";
import { MapPinIcon } from "lucide-react";
import { requireUser } from "@/lib/data/auth";
import { getNwStatus } from "@/lib/data/nusantara-war";
import { listMyLoPosts } from "@/lib/data/rally";
import { localePath } from "@/lib/i18n/config";
import { getT } from "@/lib/i18n/get-dictionary";
import { Badge } from "@/components/ui/badge";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Item, ItemContent, ItemDescription, ItemGroup, ItemMedia, ItemTitle } from "@/components/ui/item";
import { NwBoothList } from "@/features/nusantara-war/components/nw-booth-list";
import type { LangProps } from "@/types/i18n";

export async function LoPostsSection({ lang }: LangProps) {
  const t = getT(lang);
  const user = await requireUser("/lo");
  const [posts, nw] = await Promise.all([listMyLoPosts(user.id), getNwStatus()]);
  // Once teams are in Nusantara War, posts pay money instead of points, and any LO can run a booth.
  const postPath = nw.ready ? "/lo/nusantara-war/posts" : "/lo/posts";

  if (posts.length === 0 && !nw.ready) {
    return (
      <Empty className="border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <MapPinIcon />
          </EmptyMedia>
          <EmptyTitle>{t("rally.lo.emptyTitle")}</EmptyTitle>
          <EmptyDescription>{t("rally.lo.emptyDescription")}</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  // Nothing to choose with a single post.
  if (posts.length === 1 && !nw.ready) redirect(localePath(lang, `/lo/posts/${posts[0].id}`));

  const list = (
    <ItemGroup className="gap-2">
      {posts.map((post) => (
        <Item key={post.id} variant="outline" className="bg-card" render={<Link href={localePath(lang, `${postPath}/${post.id}`)} />}>
          <ItemMedia variant="icon">
            <MapPinIcon />
          </ItemMedia>
          <ItemContent>
            <ItemTitle>
              {post.name}
              {!post.is_active && <Badge variant="outline">{t("rally.admin.inactive")}</Badge>}
            </ItemTitle>
            <ItemDescription>
              {t(`rally.kind.${post.kind}`)}
              {post.location && ` · ${post.location}`}
            </ItemDescription>
          </ItemContent>
        </Item>
      ))}
    </ItemGroup>
  );

  if (!nw.ready) return list;
  return (
    <div className="space-y-8">
      {posts.length > 0 && list}
      <NwBoothList lang={lang} />
    </div>
  );
}
