import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { getCurrentUser } from "@/lib/data/auth";
import { localePath } from "@/lib/i18n/config";
import { getT } from "@/lib/i18n/get-dictionary";
import { buttonVariants } from "@/components/ui/button";
import { LanguageSwitcher } from "@/components/shared/language-switcher";
import { MobileNav } from "@/components/shared/mobile-nav";
import { SectionLink } from "@/components/shared/section-link";
import { UserMenu } from "@/components/shared/user-menu";
import { isContestSite } from "@/lib/site-mode";
import type { HeaderActionsProps } from "@/types/landing";

// Reads the session, so the header renders it inside <Suspense>.
// Guests get the Home section links (desktop and phone menu); signed-in users get only their account links,
// as in the design: logo · language · dashboard · account menu (☰). Admin and, on phones, Dashboard live in the menu.
export async function HeaderActions({ lang, sections }: HeaderActionsProps) {
  const t = getT(lang);
  // The public pages stay open while Supabase does not answer.
  const user = await getCurrentUser().catch((error) => {
    unstable_rethrow(error);
    return null;
  });
  // After the session read, so this runs at request time: the contest site keeps only language and account.
  const contestSite = isContestSite();

  // The contest site hides the full site's footer (home, registration and Rally links) from here, because this is the
  // only per-request part of the shell: the root layout and the cached footer stay exactly as on the full site.
  const hideFooter = (
    <style href="nplc-contest-site" precedence="medium">
      {"body > footer { display: none; }"}
    </style>
  );

  if (user && contestSite) {
    return (
      <div className="flex items-center gap-1">
        {hideFooter}
        <LanguageSwitcher />
        <UserMenu user={user} contestSite />
      </div>
    );
  }

  if (!user && contestSite) {
    return (
      <div className="flex items-center gap-1">
        {hideFooter}
        <LanguageSwitcher />
        <Link href={localePath(lang, "/login")} className={buttonVariants({ variant: "ghost" })}>
          {t("nav.signIn")}
        </Link>
      </div>
    );
  }

  if (user) {
    return (
      <div className="flex items-center gap-1">
        <LanguageSwitcher />
        <Link
          prefetch={false}
          href={localePath(lang, user.role === "lo" ? "/lo" : "/dashboard")}
          className={buttonVariants({ variant: "ghost", size: "sm", className: "max-sm:hidden" })}
        >
          {t(user.role === "lo" ? "nav.loPosts" : "nav.dashboard")}
        </Link>
        <UserMenu user={user} />
      </div>
    );
  }

  // Sign in / register also sit inside the phone menu, where the header has no room for them.
  const accountLinks = [
    { href: localePath(lang, "/login"), label: t("nav.signIn") },
    { href: localePath(lang, "/signup"), label: t("nav.register") },
  ];

  return (
    <>
      <nav aria-label={t("footer.navigate")} className="hidden items-center gap-1 lg:flex">
        {sections.map((link) => (
          <SectionLink key={link.href} href={link.href} className={buttonVariants({ variant: "ghost", size: "sm" })}>
            {link.label}
          </SectionLink>
        ))}
      </nav>
      <div className="flex items-center gap-1">
        <LanguageSwitcher />
        <Link href={localePath(lang, "/login")} className={buttonVariants({ variant: "ghost", className: "max-sm:hidden" })}>
          {t("nav.signIn")}
        </Link>
        <Link href={localePath(lang, "/signup")} className={buttonVariants({ className: "max-sm:hidden" })}>
          {t("nav.register")}
        </Link>
        <MobileNav links={sections} accountLinks={accountLinks} />
      </div>
    </>
  );
}
