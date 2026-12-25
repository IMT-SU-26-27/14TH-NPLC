import { getT } from "@/lib/i18n/get-dictionary";
import { formatMoney } from "@/lib/nusantara-war/format";
import { NwAssetGroup } from "@/features/nusantara-war/components/nw-asset-group";
import type { NwMyTeamProps } from "@/types/nusantara-war";

export function NwTeamAssets({ team, lang }: NwMyTeamProps) {
  const t = getT(lang);

  return (
    <div className="space-y-6">
      <NwAssetGroup
        title={`${t("nw.team.regions")} (${team.regions.length})`}
        empty={t("nw.region.none")}
        rows={team.regions.map((r) => ({
          key: r.id,
          name: r.name,
          note: `${t(`nw.region.size.${r.size}`)} · HP ${r.hp}/${r.max_hp} · Shield ${r.shield}`,
          value: formatMoney(r.value),
        }))}
      />
      <NwAssetGroup
        title={`${t("nw.booth.item")} (${team.used}/${team.capacity})`}
        empty={t("nw.item.none")}
        rows={team.items.map((i) => ({
          key: i.id,
          name: i.name,
          note: t(`nw.item.effect.${i.kind}${i.is_percent ? "Percent" : ""}`, { amount: i.amount }),
          value: `×${i.qty}`,
        }))}
      />
      <NwAssetGroup
        title={t("nw.booth.investment")}
        empty={t("nw.investment.none")}
        rows={team.holdings.map((h) => ({ key: h.asset_id, name: h.name, value: t("nw.investment.units", { count: h.units }) }))}
      />
    </div>
  );
}
