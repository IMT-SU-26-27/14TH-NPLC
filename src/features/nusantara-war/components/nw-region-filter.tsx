"use client";

import { SearchIcon } from "lucide-react";
import { useI18n } from "@/hooks/use-i18n";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { NwRegionFilterProps } from "@/types/nusantara-war";

export function NwRegionFilter({ islands, island, query, onIsland, onQuery }: NwRegionFilterProps) {
  const { t } = useI18n();
  const items = [{ value: "", label: t("nw.region.allIslands") }, ...islands.map((name) => ({ value: name, label: name }))];

  return (
    <div className="flex flex-col gap-2 sm:flex-row">
      <InputGroup className="flex-1">
        <InputGroupAddon>
          <SearchIcon />
        </InputGroupAddon>
        <InputGroupInput value={query} onChange={(e) => onQuery(e.target.value)} placeholder={t("nw.region.search")} aria-label={t("nw.region.search")} />
      </InputGroup>
      <Select items={items} value={island} onValueChange={(value) => onIsland(value ?? "")}>
        <SelectTrigger className="w-full sm:w-52" aria-label={t("nw.region.island")}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {items.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
