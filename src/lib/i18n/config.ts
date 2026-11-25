export type AppLanguage = "en" | "id";

export const SUPPORTED_LANGUAGES: readonly AppLanguage[] = ["en", "id"] as const;
export const DEFAULT_LANGUAGE: AppLanguage = "en";
export const LANGUAGE_COOKIE_NAME = "lt_lang";
export const LANGUAGE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365; // 1 year

export function isAppLanguage(value: string | null | undefined): value is AppLanguage {
  return value === "en" || value === "id";
}

export function normalizeLanguage(value: string | null | undefined): AppLanguage {
  if (!value) return DEFAULT_LANGUAGE;
  const lower = value.trim().toLowerCase();
  if (lower === "id" || lower.startsWith("id-") || lower.startsWith("id_")) {
    return "id";
  }
  return "en";
}

export function resolveAppLanguage(
  cookieLang: string | null | undefined,
  profileLocale?: string | null,
): AppLanguage {
  if (isAppLanguage(cookieLang)) return cookieLang;
  if (profileLocale) return normalizeLanguage(profileLocale);
  return DEFAULT_LANGUAGE;
}

export function languageToDefaultLocale(
  lang: AppLanguage,
  currentLocale?: string | null,
): string {
  if (lang === "id") return "id-ID";
  if (currentLocale && !currentLocale.toLowerCase().startsWith("id")) {
    return currentLocale;
  }
  return "en-US";
}
