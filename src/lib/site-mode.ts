import { siteModeSchema } from "@/lib/validations/env";

// The contest container runs the same image with SITE_MODE=contest: src/proxy.ts sends every page that is not part of
// the contest to /cp, and the header and footer drop the links that lead elsewhere. Read at request time (the proxy
// and dynamic components), never during prerendering, so one build serves both sites.
export function isContestSite(): boolean {
  return siteModeSchema.parse(process.env.SITE_MODE) === "contest";
}

// Pages the contest site serves; everything else redirects to /cp. /auth/* (email links) passes before this check.
export const CONTEST_SITE_PATHS = ["/cp", "/login", "/forgot-password", "/reset-password"];
