import { cn } from "@/lib/utils";
import { ContestBar } from "@/features/cp/components/contest-bar";
import type { ContestShellProps } from "@/types/cp";
import "@/features/cp/styles/contest-shell.css";

// Frame of a contest screen: the ContestBar in place of the site header and footer, then the page column. Without a
// contest there is nothing to put in the bar, so the site header stays. `contents` makes the bar a direct item of the
// contest layout's column, so order-first puts it above the fullscreen reminder. The problem page (view "problem") uses
// the full width and, from 1024px, exactly the height of the window (cp-shell--workspace in contest-shell.css).
export function ContestShell({ lang, context, view, children }: ContestShellProps) {
  const workspace = context !== null && view === "problem";
  const main = (
    <main
      className={cn(
        "w-full flex-1 px-4",
        workspace ? "space-y-3 py-4 lg:flex lg:min-h-[36rem] lg:flex-col lg:px-6" : "mx-auto max-w-6xl space-y-6 py-6 sm:py-8",
      )}
    >
      {children}
    </main>
  );
  if (!context) return main;

  return (
    <div className={cn("cp-shell contents", workspace && "cp-shell--workspace")}>
      <div className="order-first z-30 md:sticky md:top-0">
        <ContestBar lang={lang} context={context} view={view} round={context.session.round} />
      </div>
      {main}
    </div>
  );
}
