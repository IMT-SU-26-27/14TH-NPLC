"use client";

import { useState } from "react";
import type { NwCatalogRegion } from "@/types/nusantara-war";

// Search by region, province or owner code, and by island.
export function useNwRegionFilter<T extends Pick<NwCatalogRegion, "name" | "island" | "province" | "owner_code">>(regions: T[]) {
  const [island, setIsland] = useState("");
  const [query, setQuery] = useState("");
  const words = query.trim().toLowerCase();

  return {
    shown: regions.filter(
      (r) =>
        (!island || r.island === island) && (!words || `${r.name} ${r.province} ${r.owner_code ?? ""}`.toLowerCase().includes(words)),
    ),
    filter: { islands: [...new Set(regions.map((r) => r.island))], island, query, onIsland: setIsland, onQuery: setQuery },
  };
}
