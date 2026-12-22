import { Skeleton } from "@/components/ui/skeleton";
import type { ContestShellSkeletonProps } from "@/types/cp";
import "@/features/cp/styles/contest-shell.css";

// Same frame as ContestShell while the page loads, so moving between contest screens never flashes the site header.
export function ContestShellSkeleton({ children }: ContestShellSkeletonProps) {
  return (
    <div className="cp-shell contents">
      <div aria-hidden className="bg-card order-first flex h-[7.9rem] items-center justify-between border-b px-3 md:h-16 md:px-6">
        <Skeleton className="h-8 w-40 md:w-72" />
        <Skeleton className="h-8 w-32" />
      </div>
      <main aria-busy className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-6 sm:py-8">
        {children}
      </main>
    </div>
  );
}
