import { NextResponse, type NextRequest } from "next/server";
import { redirectWithCookies, updateSession } from "@/lib/supabase/proxy";
import { DEFAULT_LOCALE, isLocale, LOCALE_COOKIE } from "@/lib/i18n/config";
import { rallyLeaderboardOpen } from "@/lib/rally/session-visibility";
import { CONTEST_SITE_PATHS, isContestSite } from "@/lib/site-mode";

const SIGNED_IN_ONLY = ["/dashboard", "/register", "/join", "/admin", "/cp", "/lo", "/rally", "/nusantara-war", "/reset-password", "/profile"];
// LO accounts run posts only: they never register, compete or administer.
const NOT_FOR_LO = ["/dashboard", "/register", "/join", "/admin", "/cp", "/rally", "/nusantara-war"];
// /forgot-password stays open when signed in: the profile links to it for someone who forgot their current password.
const SIGNED_OUT_ONLY = ["/login", "/signup"];

function matches(path: string, prefixes: string[]) {
  return prefixes.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));
}

// 1. Every page lives under /id or /en; unprefixed URLs go to the remembered (or default) language.
// 2. Optimistic route guards on the path without its locale. Pages and RLS enforce the same rules again.
export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  // A GET moves on as a GET (303). With a 307, WebKit replayed the login form POST sent before hydration onto the
  // contest page (409, blank page). Other methods keep 307, so a server action still reaches the page it is sent to.
  const redirectStatus = request.method === "GET" || request.method === "HEAD" ? 303 : 307;

  if (pathname.startsWith("/auth/")) {
    const { response } = await updateSession(request);
    return response();
  }

  const [, first, ...rest] = pathname.split("/");
  if (!isLocale(first)) {
    const saved = request.cookies.get(LOCALE_COOKIE)?.value;
    const lang = isLocale(saved) ? saved : DEFAULT_LOCALE;
    return NextResponse.redirect(new URL(`/${lang}${pathname === "/" ? "" : pathname}${search}`, request.url), redirectStatus);
  }

  const lang = first;
  const path = `/${rest.join("/")}`;
  const contestSite = isContestSite();
  // Contest-only site: no home page, registration, dashboard, Rally or admin. Everything else goes to the contest.
  if (contestSite && !matches(path, CONTEST_SITE_PATHS)) {
    return NextResponse.redirect(new URL(`/${lang}/cp`, request.url), redirectStatus);
  }
  const { supabase, user, authDown, response } = await updateSession(request);

  const withLocale = (res: NextResponse) => {
    if (request.cookies.get(LOCALE_COOKIE)?.value !== lang) {
      res.cookies.set(LOCALE_COOKIE, lang, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
    }
    return res;
  };
  const to = (target: string, params?: Record<string, string>) => {
    const url = new URL(`/${lang}${target}`, request.url);
    Object.entries(params ?? {}).forEach(([key, value]) => url.searchParams.set(key, value));
    return withLocale(redirectWithCookies(url, response(), redirectStatus));
  };

  // Supabase did not answer: let the request through. The page checks the user again and shows "Try again" when it still
  // cannot; sending everyone to the login page or the dashboard would throw teams out in the middle of a contest.
  // Page loads only: a Server Action checks the person itself and says what is wrong. Sent to another page it may never
  // run, and the open page then blames the connection.
  if (authDown || redirectStatus === 307) return withLocale(response());

  if (!user) {
    if (matches(path, SIGNED_IN_ONLY)) return to("/login", { next: `${pathname}${search}` });
    return withLocale(response());
  }

  // Where a signed-in user goes when a page is not for them. The contest site has no dashboard, so it uses the
  // waiting room, which also explains a missing team or a contest that has not started; it must not redirect again.
  const home = (params?: Record<string, string>) =>
    !contestSite ? to("/dashboard", params) : path === "/cp/waiting" ? withLocale(response()) : to("/cp/waiting");

  if (matches(path, SIGNED_OUT_ONLY)) return contestSite ? to("/cp") : to("/dashboard");

  if (matches(path, [...NOT_FOR_LO, "/lo"])) {
    const { data: profile, error: profileError } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
    if (profileError) return withLocale(response());
    const isAdmin = profile?.role === "admin";
    const isLo = profile?.role === "lo";

    if (isLo && matches(path, NOT_FOR_LO)) return contestSite ? home() : to("/lo");
    if (matches(path, ["/lo"]) && !isLo && !isAdmin) return to("/dashboard");
    if (matches(path, ["/admin"]) && !isAdmin) return to("/dashboard");

    // /cp: accepted competitive programming teams only, and only while the admin has the contest live.
    // Scheduled (not started yet): the contest pages stay closed and send participants back to the dashboard.
    // Paused: waiting room and leaderboard only, until the admin resumes.
    // Ended: waiting room and the team's own submission history. Once the finalists of the preliminary are announced,
    // the results page and the final standings take the waiting room's place. The final's standings are not shown.
    if (matches(path, ["/cp"]) && !isAdmin) {
      const { data: access, error: accessError } = await supabase.rpc("cp_access");
      if (accessError) return withLocale(response());
      if (!access || access.length === 0) return home({ notice: "cp-not-registered" });

      // A disqualified team sees only the results page with the committee's reason, in every contest state.
      const onResult = path === "/cp/result";
      const onStandings = path === "/cp/result/leaderboard";
      const onHistory = path === "/cp/result/submissions";
      const { data: disqualified } = await supabase
        .from("registrations")
        .select("id")
        .in("id", access.map((row) => row.registration_id))
        .not("disqualified_at", "is", null)
        .limit(1);
      if (disqualified && disqualified.length > 0) {
        if (!onResult) return to("/cp/result");
        return withLocale(response());
      }
      // Once the final has started, teams that did not make it only see the results page and their submission history.
      const finalRound = access.some((row) => row.round === "final");
      if (finalRound && !access.some((row) => row.is_finalist)) return onResult || onHistory ? withLocale(response()) : to("/cp/result");
      if (onResult) return withLocale(response());

      const status = access.some((row) => row.session_status === "live")
        ? "live"
        : access.some((row) => row.session_status === "paused")
          ? "paused"
          : access.some((row) => row.session_status === "ended")
          ? "ended"
          : "scheduled";
      const onWaiting = path === "/cp/waiting";
      const onLeaderboard = path === "/cp/leaderboard";

      // The history is open whenever a round is over: after the end, and until the final starts.
      if (onHistory && (status === "ended" || (status === "scheduled" && finalRound))) return withLocale(response());
      if (status === "live" && (onWaiting || onStandings || onHistory)) return to("/cp");
      if (status === "paused" && !onWaiting && !onLeaderboard) return to("/cp/waiting");
      if (status === "ended") {
        const { data: announced } = finalRound
          ? { data: null }
          : await supabase
              .from("cp_sessions")
              .select("competition_id")
              .in("competition_id", access.map((row) => row.competition_id))
              .not("finalists_announced_at", "is", null)
              .limit(1);
        if (announced && announced.length > 0) return onStandings ? withLocale(response()) : to("/cp/result");
        if (!onWaiting) return to("/cp/waiting");
      }
      if (status === "scheduled") return home();
    }

    // /rally (the participant leaderboard): closed until the admin starts the Rally session. LOs never get here
    // (NOT_FOR_LO), admins are not affected.
    if (matches(path, ["/rally"]) && !isAdmin) {
      const { data: sessions, error: sessionsError } = await supabase.from("rally_sessions").select("status");
      if (!sessionsError && !sessions.some((session) => rallyLeaderboardOpen(session.status))) return to("/dashboard");
    }
  }

  return withLocale(response());
}

export const config = {
  // sw.js and the manifest must be served at the root, without a language prefix. /email/ holds the auth email
  // templates that Supabase Auth (GoTrue) fetches over HTTP, so they are served as plain files too.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|sw.js|manifest.webmanifest|email/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|wasm)$).*)"],
};
