import { connection } from "next/server";
import { isContestSite } from "@/lib/site-mode";
import { SiteFooter } from "@/components/shared/site-footer";
import type { LangProps } from "@/types/i18n";

// The footer links to the home page, registration and the rest of the full site, so the contest-only site leaves it
// out. connection() makes the mode a request-time read: one build serves both sites.
export async function SiteFooterOutsideContest({ lang }: LangProps) {
  await connection();
  if (isContestSite()) return null;
  return <SiteFooter lang={lang} />;
}
