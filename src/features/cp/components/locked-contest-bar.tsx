import { ContestBar } from "@/features/cp/components/contest-bar";
import { ContestBarRefresh } from "@/features/cp/components/contest-bar-refresh";
import type { LockedContestBarProps } from "@/types/team-device";
import "@/features/cp/styles/contest-shell.css";

// The contest bar of the device and tab screens: status and time left, without links to the contest pages. Like
// ContestShell, it replaces the site header and footer.
export function LockedContestBar({ lang, context }: LockedContestBarProps) {
  return (
    <div className="cp-shell contents">
      <div className="order-first z-30 md:sticky md:top-0">
        <ContestBar lang={lang} context={context} view="locked" round={context.session.round} />
      </div>
      <ContestBarRefresh competitionId={context.competitionId} updatedAt={context.session.updated_at} />
    </div>
  );
}
