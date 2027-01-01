import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { NwCutLoadGuard } from "@/features/nusantara-war/components/nw-cut-load-guard";
import { NwDeviceGate } from "@/features/nusantara-war/components/nw-device-gate";

export default function NusantaraWarLayout({ children }: LayoutProps<"/[lang]/nusantara-war">) {
  return (
    <>
      <NwCutLoadGuard />
      <Suspense fallback={<Skeleton className="mx-auto mt-6 h-[32rem] w-full max-w-xl" />}>
        <NwDeviceGate>{children}</NwDeviceGate>
      </Suspense>
    </>
  );
}
