"use client";

import { cn } from "@/lib/utils";
import { ResizableHandle } from "@/components/ui/resizable";
import type { PanelDividerProps } from "@/types/cp";

// The gap between two panels, with six dots to drag. Double-click puts the panels back.
// The dots are a background, because the shadcn handle draws a bar and takes no children.
export function PanelDivider({ id, label, onReset }: PanelDividerProps) {
  return (
    <ResizableHandle
      id={id}
      aria-label={label}
      title={label}
      disableDoubleClick
      onDoubleClick={onReset}
      className={cn(
        "before:text-muted-foreground w-3 rounded-sm bg-transparent before:h-[15px] before:w-[10px] before:bg-[radial-gradient(circle,currentColor_1.25px,transparent_1.6px)] before:bg-size-[5px_5px] hover:before:text-primary after:hidden",
        "aria-[orientation=horizontal]:h-3 aria-[orientation=horizontal]:before:h-[10px] aria-[orientation=horizontal]:before:w-[15px]",
      )}
    />
  );
}
