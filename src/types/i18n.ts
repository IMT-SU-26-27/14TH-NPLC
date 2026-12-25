import type { id } from "@/lib/i18n/dictionaries/id";

export type Locale = "id" | "en";

// The Indonesian dictionary is the source of truth; English must match its shape.
export type Dictionary = typeof id;

export type TranslateParams = Record<string, string | number>;
export type Translate = (key: string, params?: TranslateParams) => string;

export type I18nContextValue = {
  lang: Locale;
  dict: Dictionary;
};

export type I18nProviderProps = I18nContextValue & {
  children: React.ReactNode;
};

export type LangParams = Promise<{ lang: string }>;

export type LangPageProps = {
  params: LangParams;
};

export type LangProps = {
  lang: Locale;
};
