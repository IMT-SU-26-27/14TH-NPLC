import { LaptopIcon, SmartphoneIcon } from "lucide-react";
import type { DeviceFactProps } from "@/types/team-device";

const PHONE = /iPhone|iPad|Android/;

// One "label: device" line of a dl. device is the browser label, only used to pick the icon.
export function DeviceFact({ label, device, children }: DeviceFactProps) {
  const Icon = PHONE.test(device ?? "") ? SmartphoneIcon : LaptopIcon;
  return (
    <div className="grid grid-cols-[8.25rem_minmax(0,1fr)] gap-x-2 border-b py-2.5">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="flex min-w-0 items-center gap-1.5">
        <Icon aria-hidden className="size-3.5 shrink-0" />
        <span className="min-w-0 break-words">{children}</span>
      </dd>
    </div>
  );
}
