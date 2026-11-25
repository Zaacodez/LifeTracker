"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { setLanguagePreference } from "@/lib/i18n/actions";
import {
  LANGUAGE_COOKIE_MAX_AGE,
  LANGUAGE_COOKIE_NAME,
  type AppLanguage,
} from "@/lib/i18n/config";
import { getDictionary, type Dictionary } from "@/lib/i18n/dictionaries";

type LanguageContextValue = {
  lang: AppLanguage;
  t: Dictionary;
  isSwitching: boolean;
  setLanguage: (
    nextLang: AppLanguage,
    options?: { showToast?: boolean; onSuccess?: (locale?: string) => void },
  ) => void;
};

const LanguageContext = React.createContext<LanguageContextValue | null>(null);

export function LanguageProvider({
  initialLang,
  children,
}: {
  initialLang: AppLanguage;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [lang, setLang] = React.useState<AppLanguage>(initialLang);
  const [isSwitching, startTransition] = React.useTransition();

  React.useEffect(() => {
    setLang(initialLang);
  }, [initialLang]);

  React.useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const setLanguage = React.useCallback(
    (
      nextLang: AppLanguage,
      options?: { showToast?: boolean; onSuccess?: (locale?: string) => void },
    ) => {
      if (nextLang === lang) return;

      const prevLang = lang;
      setLang(nextLang);
      document.documentElement.lang = nextLang;
      document.cookie = `${LANGUAGE_COOKIE_NAME}=${nextLang}; path=/; max-age=${LANGUAGE_COOKIE_MAX_AGE}; SameSite=Lax`;

      startTransition(async () => {
        const res = await setLanguagePreference(nextLang);
        if (!res.ok) {
          setLang(prevLang);
          document.documentElement.lang = prevLang;
          document.cookie = `${LANGUAGE_COOKIE_NAME}=${prevLang}; path=/; max-age=${LANGUAGE_COOKIE_MAX_AGE}; SameSite=Lax`;
          toast.error(res.error.message);
          return;
        }

        if (options?.showToast) {
          toast.success(getDictionary(nextLang).language.switchedToast);
        }
        options?.onSuccess?.(res.data.locale);
        router.refresh();
      });
    },
    [lang, router],
  );

  const value = React.useMemo<LanguageContextValue>(
    () => ({
      lang,
      t: getDictionary(lang),
      isSwitching,
      setLanguage,
    }),
    [lang, isSwitching, setLanguage],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageContextValue {
  const ctx = React.useContext(LanguageContext);
  if (!ctx) {
    throw new Error("useLanguage must be used within LanguageProvider");
  }
  return ctx;
}
