"use client";

import { useState } from "react";
import { stillOwned } from "@/lib/nusantara-war/quantities";
import { useI18n } from "@/hooks/use-i18n";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { FieldGroup, FieldLegend, FieldSet } from "@/components/ui/field";
import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemTitle } from "@/components/ui/item";
import { NwDealButton } from "@/features/nusantara-war/components/nw-deal-button";
import { NwHealth } from "@/features/nusantara-war/components/nw-health";
import { NwItemQuantities } from "@/features/nusantara-war/components/nw-item-quantities";
import { NwSelectField } from "@/features/nusantara-war/components/nw-select-field";
import type { NwBoothPanelProps } from "@/types/nusantara-war";

const SELF = "team";

export function NwBoothDefense({ team, disabled, onDeal }: NwBoothPanelProps) {
  const { t } = useI18n();
  const [chosen, setChosen] = useState(SELF);
  const [chosenShields, setChosenShields] = useState<Record<string, number>>({});

  const targets = [{ value: SELF, label: t("nw.defense.self") }, ...team.regions.map((r) => ({ value: String(r.id), label: r.name }))];
  const region = team.regions.find((r) => String(r.id) === chosen);
  // A region lost in the meantime: the LO picks again, so an open confirm never switches to the team by itself.
  const lost = chosen !== SELF && !region;
  const target = region ?? team;
  const name = lost ? "…" : (region?.name ?? t("nw.defense.self"));
  const owned = team.items.filter((i) => i.kind === "shield");
  const shields = stillOwned(owned, chosenShields);
  const points = owned.reduce((sum, i) => sum + i.amount * (shields[i.id] ?? 0), 0);
  const heals = team.items.filter((i) => i.kind === "heal");
  const { hp = 0, max_hp: maxHp = 0, shield = 0 } = target;

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("nw.defense.title")}</CardTitle>
        <CardDescription>{t("nw.defense.lead")}</CardDescription>
      </CardHeader>
      <CardContent>
        <FieldGroup>
          <NwSelectField name="defend" label={t("nw.defense.target")} items={targets} value={chosen} onValueChange={setChosen} />
          {!lost && <NwHealth hp={hp} maxHp={maxHp} shield={shield} />}
          <FieldSet>
            <FieldLegend>Shield</FieldLegend>
            <NwItemQuantities items={owned} value={shields} disabled={disabled} onChange={setChosenShields} />
            <NwDealButton
              deal={points > 0 && !lost ? { type: "shield", regionId: region?.id, items: shields } : null}
              label={t("nw.defense.addShield", { points })}
              description={t("nw.deal.confirm.shield", { team: team.name, target: name, points })}
              disabled={disabled}
              onDeal={onDeal}
              onDone={() => setChosenShields({})}
              className="h-12 w-full text-base"
            />
          </FieldSet>
          <FieldSet>
            <FieldLegend>{t("nw.defense.heal")}</FieldLegend>
            {heals.length === 0 ? (
              <p className="text-muted-foreground text-sm">{t("nw.item.none")}</p>
            ) : (
              <ItemGroup className="gap-2">
                {heals.map((item) => (
                  <Item key={item.id} variant="outline" size="sm">
                    <ItemContent>
                      <ItemTitle>{item.name}</ItemTitle>
                      <ItemDescription>{t("nw.item.has", { qty: item.qty })}</ItemDescription>
                    </ItemContent>
                    <ItemActions>
                      <NwDealButton
                        deal={lost ? null : { type: "heal", regionId: region?.id, itemId: item.id }}
                        label={t("nw.defense.use")}
                        description={t("nw.deal.confirm.heal", { team: team.name, target: name, item: item.name })}
                        disabled={disabled || hp >= maxHp}
                        onDeal={onDeal}
                        variant="outline"
                      />
                    </ItemActions>
                  </Item>
                ))}
              </ItemGroup>
            )}
          </FieldSet>
        </FieldGroup>
      </CardContent>
    </Card>
  );
}
