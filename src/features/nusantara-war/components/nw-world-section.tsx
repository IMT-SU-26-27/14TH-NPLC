import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeftIcon } from "lucide-react";
import { requireUser } from "@/lib/data/auth";
import { getNwStatus, getNwWorld } from "@/lib/data/nusantara-war";
import { localePath } from "@/lib/i18n/config";
import { getT } from "@/lib/i18n/get-dictionary";
import { formatMoney } from "@/lib/nusantara-war/format";
import { buttonVariants } from "@/components/ui/button";
import { RefreshButton } from "@/components/shared/refresh-button";
import { NwAssetGroup } from "@/features/nusantara-war/components/nw-asset-group";
import { NwWorldRegions } from "@/features/nusantara-war/components/nw-world-regions";
import type { LangProps } from "@/types/i18n";

// Refreshed by hand: 150 regions to every phone on every sale would be most of the server's work.
export async function NwWorldSection({ lang }: LangProps) {
  const t = getT(lang);
  await requireUser("/nusantara-war/regions");
  if (!(await getNwStatus()).playing) redirect(localePath(lang, "/dashboard"));
  const { items, regions } = await getNwWorld();

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-2">
        <Link prefetch={false} href={localePath(lang, "/nusantara-war")} className={buttonVariants({ variant: "ghost", size: "sm", className: "-ml-2" })}>
          <ArrowLeftIcon />
          {t("nw.world.back")}
        </Link>
        <RefreshButton />
      </div>
      <h1 className="font-heading text-2xl font-semibold tracking-tight">{t("nw.world.title")}</h1>
      <NwAssetGroup
        title={t("nw.world.items")}
        empty={t("nw.world.noItems")}
        rows={items.map((i) => ({
          key: i.id,
          name: i.name,
          note: t(`nw.item.effect.${i.kind}${i.is_percent ? "Percent" : ""}`, { amount: i.amount }),
          value: formatMoney(i.price),
        }))}
      />
      <section className="space-y-3">
        <h2 className="font-heading font-semibold">{t("nw.team.regions")}</h2>
        <NwWorldRegions regions={regions} />
      </section>
    </div>
  );
}
