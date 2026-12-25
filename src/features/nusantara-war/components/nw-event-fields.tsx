"use client";

import { useState } from "react";
import { useI18n } from "@/hooks/use-i18n";
import { NwInputField } from "@/features/nusantara-war/components/nw-input-field";
import { NwSelectField } from "@/features/nusantara-war/components/nw-select-field";
import type { NwEventFieldsProps } from "@/types/nusantara-war";

// The fields that belong to one type of event.
export function NwEventFields({ type, options, errors }: NwEventFieldsProps) {
  const { t } = useI18n();
  const [target, setTarget] = useState("all");
  const targets = [
    { value: "all", label: t("nw.admin.events.allTeams") },
    { value: "random", label: t("nw.admin.events.randomTeams") },
    ...options.teams,
  ];
  const areas = [{ value: "all", label: t("nw.admin.events.allRegions") }, ...options.islands, ...options.provinces];
  const pct = <NwInputField name="pct" type="number" step="any" label={t("nw.admin.events.pct")} hint={t("nw.admin.events.pctHint")} errors={errors} required />;

  if (type === "investment") {
    return (
      <>
        <NwSelectField name="assetId" label={t("nw.admin.events.asset")} items={options.assets} defaultValue={options.assets[0]?.value} />
        {pct}
        <NwInputField name="durationMin" type="number" min={1} max={240} defaultValue={5} label={t("nw.admin.events.durationMin")} errors={errors} required />
      </>
    );
  }
  if (type === "region_value") {
    return (
      <>
        <NwSelectField name="area" label={t("nw.admin.events.area")} items={areas} defaultValue="all" />
        {pct}
      </>
    );
  }
  return (
    <>
      <NwSelectField name="target" label={t("nw.admin.events.target")} items={targets} value={target} onValueChange={setTarget} />
      {target === "random" && (
        <NwInputField name="count" type="number" min={1} max={200} defaultValue={5} label={t("nw.admin.events.count")} errors={errors} required />
      )}
      {type === "system_attack" ? (
        <NwInputField name="damage" type="number" min={1} max={10000} label={t("nw.admin.events.damage")} errors={errors} required />
      ) : (
        <>
          <NwInputField name="amount" type="number" step={1} label={t("nw.admin.events.amount")} hint={t("nw.admin.events.amountHint")} errors={errors} required />
          <NwInputField name="reason" maxLength={300} label={t("nw.admin.events.reason")} hint={t("nw.admin.events.reasonHint")} errors={errors} required />
        </>
      )}
    </>
  );
}
