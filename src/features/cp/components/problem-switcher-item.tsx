"use client";

import Link from "next/link";
import { CircleCheckIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { ProblemSwitcherItemProps } from "@/types/cp";

// One letter of the problem switcher, with the problem's title on hover or focus.
export function ProblemSwitcherItem({ href, letter, title, label, current, solved, wrongAttempts }: ProblemSwitcherItemProps) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Link
            href={href}
            aria-label={label}
            aria-current={current ? "page" : undefined}
            className={cn(
              buttonVariants({ variant: "outline" }),
              "bg-card min-w-11 gap-1 font-mono font-semibold max-lg:h-11 max-lg:px-2",
              current && "border-primary text-primary hover:text-primary",
            )}
          />
        }
      >
        {letter}
        {solved ? (
          <CircleCheckIcon className="text-success size-3.5" />
        ) : (
          wrongAttempts > 0 && <span className="text-destructive text-xs">×{wrongAttempts}</span>
        )}
      </TooltipTrigger>
      <TooltipContent>{title}</TooltipContent>
    </Tooltip>
  );
}
