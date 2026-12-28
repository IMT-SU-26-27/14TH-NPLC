import Link from "next/link";
import { ArrowLeftIcon } from "lucide-react";
import { localePath } from "@/lib/i18n/config";
import { getT } from "@/lib/i18n/get-dictionary";
import { buttonVariants } from "@/components/ui/button";
import type { ResultHeadingProps } from "@/types/cp";

// Heading of the pages behind the results page. Back goes to /cp: the proxy picks the results page or the waiting room.
export function ResultHeading({ lang, title, lead }: ResultHeadingProps) {
  return (
    <div className="space-y-1">
      <Link href={localePath(lang, "/cp")} prefetch={false} className={buttonVariants({ variant: "ghost", className: "-ml-2.5" })}>
        <ArrowLeftIcon />
        {getT(lang)("cp.afterContest.back")}
      </Link>
      <h1 className="font-heading text-2xl font-semibold tracking-tight">{title}</h1>
      <p className="text-muted-foreground text-sm">{lead}</p>
    </div>
  );
}
