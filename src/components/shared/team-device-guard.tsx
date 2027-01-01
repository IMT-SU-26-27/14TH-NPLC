"use client";

import { usePathname } from "next/navigation";
import { useTeamDevice } from "@/hooks/use-team-device";
import { Skeleton } from "@/components/ui/skeleton";
import { TeamDeviceLockScreen } from "@/components/shared/team-device-lock-screen";
import { TeamDeviceRequestDialog } from "@/components/shared/team-device-request-dialog";
import type { TeamDeviceGuardProps } from "@/types/team-device";

// One device per team, on the CP contest pages and the Nusantara War team pages. A device that does not hold the team
// gets the lock screen in place of the pages, and its leave-the-page monitor never runs (it would record events for the
// team). Until the first check answers, the pages render hidden and inert behind a placeholder, so they neither flash
// nor remount once the check is in.
// This is a screen, not the enforcement: Run and Submit are refused on the server for any other device.
// The results page is outside the rule: every member reads the team's result on their own phone.
export function TeamDeviceGuard({ competitionId, competitionType, monitor, bar, children }: TeamDeviceGuardProps) {
  const onResult = usePathname().includes("/cp/result");
  const { state, movedAway, request, answer } = useTeamDevice(competitionId, !onResult);

  if (onResult) return children;

  if (state !== null && state.status !== "active" && state.status !== "off") {
    return <TeamDeviceLockScreen competitionType={competitionType} state={state} movedAway={movedAway} onRequest={request} bar={bar} />;
  }

  const checking = state === null;
  return (
    <>
      {checking && <Skeleton className="mx-auto mt-8 h-96 w-full max-w-6xl" />}
      {!checking && monitor}
      {state?.status === "active" && state.requestAt !== null && <TeamDeviceRequestDialog competitionType={competitionType} state={state} onAnswer={answer} />}
      <div className={checking ? "hidden" : "contents"} inert={checking}>
        {children}
      </div>
    </>
  );
}
