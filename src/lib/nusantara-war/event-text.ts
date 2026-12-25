import { nwFailure } from "@/lib/nusantara-war/errors";
import { formatMoney } from "@/lib/nusantara-war/format";
import type { Translate } from "@/types/i18n";
import type { NwAdminEvent, NwEventOptions } from "@/types/nusantara-war";

const signed = (value: unknown) => (Number(value) > 0 ? `+${value}` : String(value));

// One line that says what an event does, for the admin's list.
export function nwEventText(event: NwAdminEvent, options: NwEventOptions, t: Translate): string {
  const p = event.payload as Record<string, unknown>;
  const teams = () => {
    if (p.target === "random") return t("nw.admin.events.text.random", { count: Number(p.count) });
    if (p.target === "teams") return (p.registration_ids as string[]).map((id) => options.teams.find((x) => x.value === id)?.label ?? "?").join(", ");
    return t("nw.admin.events.allTeams");
  };

  switch (event.type) {
    case "investment":
      return t("nw.admin.events.text.investment", {
        asset: options.assets.find((a) => a.value === String(p.asset_id))?.label ?? "?",
        pct: signed(p.target_pct),
        minutes: Math.round((event.duration_sec ?? 0) / 60),
      });
    case "region_value":
      return t("nw.admin.events.text.region_value", { area: String(p.scope_value ?? t("nw.admin.events.allRegions")), pct: signed(p.pct) });
    case "system_attack":
      return t("nw.admin.events.text.system_attack", { teams: teams(), damage: Number(p.damage) });
    case "cash_adjust":
      return t("nw.admin.events.text.cash_adjust", { teams: teams(), amount: formatMoney(Number(p.amount)), reason: String(p.reason) });
  }
}

// Why a scheduled event did nothing, or null. The database marks it done, with the error instead of a result.
export function nwEventError(event: NwAdminEvent, t: Translate): string | null {
  if (!event.result || typeof event.result !== "object" || !("error" in event.result)) return null;
  const { error, detail } = event.result as { error: string; detail?: string };
  const { message, params } = nwFailure({ code: "P0001", message: error, details: detail || null });
  return t(message, params);
}
