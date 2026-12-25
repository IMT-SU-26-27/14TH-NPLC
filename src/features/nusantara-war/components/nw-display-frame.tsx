"use client";

import Image from "next/image";
import { MegaphoneIcon } from "lucide-react";
import { NwClock } from "@/features/nusantara-war/components/nw-clock";
import type { NwDisplayFrameProps } from "@/types/nusantara-war";

// A 1920x1080 hall screen, like the contest's: covers the admin pages completely.
export function NwDisplayFrame({ title, clock, ticker, children }: NwDisplayFrameProps) {
  return (
    <div className="bg-background fixed inset-0 z-50 flex flex-col overflow-auto">
      <header className="bg-card flex h-[104px] shrink-0 items-center gap-8 border-b px-12">
        <span className="flex shrink-0 items-center gap-3">
          <Image src="/shared/logo-star.webp" alt="" aria-hidden width={36} height={44} className="h-11 w-auto" />
          <Image src="/shared/logo-nplc-xiv.webp" alt="NPLC XIV" width={216} height={44} className="h-11 w-auto" />
        </span>
        <span aria-hidden className="bg-border h-14 w-px shrink-0" />
        <h1 className="font-heading min-w-0 flex-1 truncate text-4xl font-semibold tracking-tight">{title}</h1>
        <NwClock key={clock.server_now} clock={clock} size="lg" />
      </header>
      <main className="min-h-0 flex-1 px-12 py-4">{children}</main>
      {ticker[0] && (
        <footer aria-live="polite" className="bg-primary text-primary-foreground flex h-16 shrink-0 items-center gap-4 px-12 text-2xl font-medium">
          <MegaphoneIcon className="size-7 shrink-0" />
          <p className="truncate">{ticker[0].text}</p>
        </footer>
      )}
    </div>
  );
}
