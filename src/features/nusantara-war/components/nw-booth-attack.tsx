"use client";

import { useState } from "react";
import { stillOwned } from "@/lib/nusantara-war/quantities";
import { useI18n } from "@/hooks/use-i18n";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { FieldGroup, FieldLegend, FieldSet } from "@/components/ui/field";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { NwDealButton } from "@/features/nusantara-war/components/nw-deal-button";
import { NwItemQuantities } from "@/features/nusantara-war/components/nw-item-quantities";
import { NwSelectField } from "@/features/nusantara-war/components/nw-select-field";
import type { NwBoothPanelProps, NwDeal } from "@/types/nusantara-war";

// The target's HP and shield are never shown here: the booth does not get them.
export function NwBoothAttack({ catalog, team, disabled, onDeal }: NwBoothPanelProps) {
  const { t } = useI18n();
  const [mode, setMode] = useState("team");
  const [targetId, setTargetId] = useState("");
  const [regionId, setRegionId] = useState("");
  const [chosen, setChosen] = useState<Record<string, number>>({});

  const weapons = team.items.filter((i) => i.kind === "attack");
  const items = stillOwned(weapons, chosen);
  const damage = weapons.reduce((sum, i) => sum + i.amount * (items[i.id] ?? 0), 0);
  const teams = (catalog.teams ?? [])
    .filter((x) => x.registration_id !== team.registration_id)
    .map((x) => ({ value: x.registration_id, label: `${x.code} · ${x.name}` }));
  const owned = (catalog.regions ?? []).filter((r) => r.owner_id && r.owner_id !== team.registration_id);
  const regions = owned.map((r) => ({ value: String(r.id), label: `${r.name} · ${r.owner_code}` }));
  // Undefined once somebody else has taken or sold the chosen region.
  const region = owned.find((r) => String(r.id) === regionId);

  let deal: NwDeal | null = null;
  if (damage > 0 && mode === "team" && targetId) deal = { type: "attack_team", targetId, items };
  if (damage > 0 && mode === "region" && region?.owner_id) deal = { type: "attack_region", regionId: region.id, ownerId: region.owner_id, items };
  const target = (mode === "team" ? teams.find((x) => x.value === targetId) : regions.find((x) => x.value === regionId))?.label ?? "";

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("nw.attack.title")}</CardTitle>
        <CardDescription>{t("nw.attack.lead")}</CardDescription>
      </CardHeader>
      <CardContent>
        <FieldGroup>
          <Tabs value={mode} onValueChange={(value) => setMode(String(value))} className="gap-4">
            <TabsList>
              <TabsTrigger value="team">{t("nw.attack.team")}</TabsTrigger>
              <TabsTrigger value="region">{t("nw.attack.region")}</TabsTrigger>
            </TabsList>
            <TabsContent value="team">
              <NwSelectField name="target" label={t("nw.attack.targetTeam")} items={teams} value={targetId} onValueChange={setTargetId} />
            </TabsContent>
            <TabsContent value="region">
              {regions.length === 0 ? (
                <p className="text-muted-foreground text-sm">{t("nw.attack.noRegions")}</p>
              ) : (
                <NwSelectField name="region" label={t("nw.attack.targetRegion")} items={regions} value={region ? regionId : ""} onValueChange={setRegionId} />
              )}
            </TabsContent>
          </Tabs>
          <FieldSet>
            <FieldLegend>{t("nw.attack.items")}</FieldLegend>
            <NwItemQuantities items={weapons} value={items} disabled={disabled} onChange={setChosen} />
          </FieldSet>
          <NwDealButton
            deal={deal}
            label={t("nw.attack.action", { damage })}
            description={t("nw.deal.confirm.attack", { team: team.name, target, damage })}
            disabled={disabled}
            onDeal={onDeal}
            onDone={() => setChosen({})}
            variant="destructive"
            className="h-12 w-full text-base"
          />
        </FieldGroup>
      </CardContent>
    </Card>
  );
}
