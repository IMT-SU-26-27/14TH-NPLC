import type { Tables } from "@/types/database";
import type { LangParams, Locale } from "@/types/i18n";

export type Profile = Tables<"profiles">;

export type CurrentUser = Pick<Profile, "id" | "email" | "full_name" | "role" | "avatar_url" | "created_at">;

export type AuthFormProps = {
  next?: string;
};

export type AuthSearchParams = Promise<{ next?: string; error?: string }>;

export type AuthPageProps = {
  params: LangParams;
  searchParams: AuthSearchParams;
};

export type AuthFormLoaderProps = {
  mode: "login" | "signup" | "forgot";
  lang: Locale;
  searchParams: AuthSearchParams;
};

export type UserMenuProps = {
  user: CurrentUser;
};

