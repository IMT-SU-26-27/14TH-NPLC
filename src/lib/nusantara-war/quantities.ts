import type { NwOwnedItem } from "@/types/nusantara-war";

// The chosen quantities a team still has: items can be used or taken at another booth while they are chosen here.
export function stillOwned(items: Pick<NwOwnedItem, "id" | "qty">[], chosen: Record<string, number>): Record<string, number> {
  return Object.fromEntries(items.map((i) => [i.id, Math.min(chosen[i.id] ?? 0, i.qty)]).filter(([, qty]) => Number(qty) > 0));
}
