import { HeartIcon, ShieldIcon } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import type { NwHealthProps } from "@/types/nusantara-war";

export function NwHealth({ hp, maxHp, shield }: NwHealthProps) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-4 font-medium tabular-nums">
        <span className="flex items-center gap-2">
          <HeartIcon aria-hidden className="size-4" />
          HP {hp}/{maxHp}
        </span>
        <span className="flex items-center gap-2">
          <ShieldIcon aria-hidden className="size-4" />
          Shield {shield}
        </span>
      </div>
      <Progress value={maxHp > 0 ? (hp / maxHp) * 100 : 0} aria-label="HP" />
    </div>
  );
}
