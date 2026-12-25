import { ContestBar } from "@/features/cp/components/contest-bar";
import type { ContestShellProps } from "@/types/cp";
import "@/features/cp/styles/contest-shell.css";

// Frame of a contest screen: the ContestBar in place of the site header and footer, then the page column. Without a
// contest there is nothing to put in the bar, so the site header stays. `contents` makes the bar a direct item of the
// contest layout's column, so order-first puts it above the fullscreen reminder.
export function ContestShell({ lang, context, view, children }: ContestShellProps) {
  const main = <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-6 sm:py-8">{children}</main>;
  if (!context) return main;

  return (
    <div className="cp-shell contents">
      <div className="order-first z-30 md:sticky md:top-0">
        <ContestBar lang={lang} context={context} view={view} round={context.session.round} />
      </div>
      {main}
    </div>
  );
}
