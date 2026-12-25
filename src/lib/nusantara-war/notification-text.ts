import { formatMoney } from "@/lib/nusantara-war/format";
import type { Translate } from "@/types/i18n";
import type { NwNotification } from "@/types/nusantara-war";

const MONEY = ["amount", "cash_lost", "assets", "items", "total"];

// A notification as one sentence. The database stores only the facts, so each phone shows them in its own language.
export function nwNotificationText({ kind, data }: NwNotification, t: Translate): string {
  const by = (data.by ?? {}) as { system?: boolean; code?: string; name?: string };
  const params: Record<string, string | number> = {
    by: by.system ? t("nw.notification.bySystem") : by.code ? `${by.code} ${by.name ?? ""}`.trim() : t("nw.notification.byHidden"),
  };
  for (const [key, value] of Object.entries(data)) {
    if (typeof value === "number") params[key] = MONEY.includes(key) || (key === "regions" && kind === "round_converted") ? formatMoney(Math.abs(value)) : value;
    else if (typeof value === "string") params[key] = value;
  }
  // An adjustment can also take money away.
  return t(`nw.notification.${kind === "adjustment" && Number(data.amount) < 0 ? "adjustment_minus" : kind}`, params);
}
