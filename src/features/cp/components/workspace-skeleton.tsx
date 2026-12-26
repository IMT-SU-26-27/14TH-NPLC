import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

// The problem page's panels while they load, in their starting widths. Phones show the problem first.
export function WorkspaceSkeleton() {
  return (
    <div aria-hidden className="flex flex-1 flex-col gap-3">
      <div className="flex min-h-10 items-center gap-1.5">
        {["a", "b", "c", "d", "e", "f"].map((key) => (
          <Skeleton key={key} className="h-8 w-11 max-lg:h-11" />
        ))}
      </div>
      <Skeleton className="h-12 lg:hidden" />
      <div className="grid flex-1 gap-3 lg:grid-cols-[400px_minmax(0,1fr)] xl:grid-cols-[500px_minmax(0,1fr)] min-[90rem]:grid-cols-[560px_minmax(0,1fr)]">
        <Card className="min-h-96 gap-3 p-5">
          <Skeleton className="h-6 w-3/5" />
          <Skeleton className="h-3.5 w-2/5" />
          <Skeleton className="h-4 w-1/3" />
          <Skeleton className="mt-4 h-3.5" />
          <Skeleton className="h-3.5 w-11/12" />
          <Skeleton className="h-3.5 w-5/6" />
          <Skeleton className="mt-4 h-20" />
        </Card>
        <div className="grid gap-3 max-lg:hidden lg:grid-rows-[minmax(0,1.2fr)_minmax(0,1fr)]">
          <Card className="gap-3 p-3">
            <Skeleton className="h-8" />
            <Skeleton className="flex-1" />
          </Card>
          <Card className="gap-3 p-3">
            <Skeleton className="h-8 w-2/5" />
            <Skeleton className="h-3.5" />
            <Skeleton className="h-3.5" />
          </Card>
        </div>
      </div>
    </div>
  );
}
