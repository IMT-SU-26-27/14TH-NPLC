import Link from "next/link";
import { StoreIcon } from "lucide-react";
import { localePath } from "@/lib/i18n/config";
import { getT } from "@/lib/i18n/get-dictionary";
import { NW_BOOTHS } from "@/lib/validations/nusantara-war";
import { Item, ItemContent, ItemGroup, ItemMedia, ItemTitle } from "@/components/ui/item";
import type { LangProps } from "@/types/i18n";

export function NwBoothList({ lang }: LangProps) {
  const t = getT(lang);

  return (
    <section className="space-y-3">
      <h2 className="font-heading text-lg font-semibold">{t("nw.lo.booths")}</h2>
      <ItemGroup className="grid gap-2 sm:grid-cols-2">
        {NW_BOOTHS.map((booth) => (
          <Item key={booth} variant="outline" className="bg-card" render={<Link href={localePath(lang, `/lo/nusantara-war/booths/${booth}`)} />}>
            <ItemMedia variant="icon">
              <StoreIcon />
            </ItemMedia>
            <ItemContent>
              <ItemTitle>{t(`nw.booth.${booth}`)}</ItemTitle>
            </ItemContent>
          </Item>
        ))}
      </ItemGroup>
    </section>
  );
}
