import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { isAuthRetryableFetchError } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { localePath } from "@/lib/i18n/config";
import { getRequestLocale } from "@/lib/i18n/server";
import type { CurrentUser } from "@/types/auth";

// Deduplicated per request, so layouts and pages can both call it. Null means signed out; when Supabase does not answer it
// throws, because "signed out" would send a signed-in team to the login page.
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (isAuthRetryableFetchError(error)) throw new Error(`Could not check the signed-in user: ${error.message}`);
  if (!user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, email, full_name, role, avatar_url, created_at")
    .eq("id", user.id)
    .maybeSingle()
    .throwOnError();

  return profile;
});

// For Server Actions, which answer NOT_ADMIN instead of redirecting like requireAdmin.
export async function isAdmin(): Promise<boolean> {
  return (await getCurrentUser())?.role === "admin";
}

export const NOT_ADMIN = "errors.adminOnly";

export async function requireUser(next = "/dashboard"): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) {
    const lang = await getRequestLocale();
    redirect(`${localePath(lang, "/login")}?next=${encodeURIComponent(localePath(lang, next))}`);
  }
  return user;
}

export async function requireAdmin(): Promise<CurrentUser> {
  const user = await requireUser("/admin");
  if (user.role !== "admin") redirect(localePath(await getRequestLocale(), "/dashboard"));
  return user;
}
