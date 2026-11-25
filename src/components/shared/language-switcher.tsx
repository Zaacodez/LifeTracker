"use client";

import { Check, Globe } from "lucide-react";
import { useLanguage } from "@/components/i18n/language-provider";
import type { AppLanguage } from "@/lib/i18n/config";
import { cn } from "@/lib/utils";

type LanguageSwitcherProps = {
  variant?: "compact" | "cards";
  showToast?: boolean;
  onLanguageChanged?: (lang: AppLanguage, locale?: string) => void;
  className?: string;
};

export function LanguageSwitcher({
  variant = "compact",
  showToast = false,
  onLanguageChanged,
  className,
}: LanguageSwitcherProps) {
  const { lang, t, isSwitching, setLanguage } = useLanguage();

  const options: { value: AppLanguage; label: string; shortLabel: string; desc: string }[] = [
    {
      value: "en",
      label: t.language.english,
      shortLabel: "English",
      desc: t.language.englishDesc,
    },
    {
      value: "id",
      label: t.language.indonesian,
      shortLabel: "Bahasa Indonesia",
      desc: t.language.indonesianDesc,
    },
  ];

  function handleSelect(nextLang: AppLanguage) {
    setLanguage(nextLang, {
      showToast,
      onSuccess: (locale) => onLanguageChanged?.(nextLang, locale),
    });
  }

  if (variant === "cards") {
    return (
      <div
        role="group"
        aria-label={t.language.ariaLabel}
        className={cn("grid gap-3 sm:grid-cols-2 max-w-xl", className)}
      >
        {options.map((opt) => {
          const active = lang === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              disabled={isSwitching}
              aria-pressed={active}
              onClick={() => handleSelect(opt.value)}
              className={cn(
                "flex items-center justify-between rounded-lg border p-4 text-left transition-colors cursor-pointer disabled:opacity-70",
                active
                  ? "border-brand bg-brand-subtle/60 text-brand"
                  : "border-border-hairline bg-surface hover:bg-subtle text-ink",
              )}
            >
              <div>
                <p className="text-sm font-semibold">{opt.label}</p>
                <p className="text-xs text-ink-secondary">{opt.desc}</p>
              </div>
              {active && <Check className="h-4 w-4 shrink-0" />}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div
      role="group"
      aria-label={t.language.ariaLabel}
      className={cn(
        "inline-flex items-center gap-1 rounded-md border border-border-hairline bg-surface p-0.5 text-xs",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="inline-flex items-center pl-1.5 pr-0.5 text-ink-muted"
      >
        <Globe className="h-3.5 w-3.5" strokeWidth={1.75} />
      </span>
      {options.map((opt) => {
        const active = lang === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            disabled={isSwitching}
            aria-pressed={active}
            onClick={() => handleSelect(opt.value)}
            className={cn(
              "rounded px-2 py-1 font-medium transition-colors cursor-pointer disabled:opacity-70",
              active
                ? "bg-brand-subtle text-brand"
                : "text-ink-secondary hover:bg-subtle hover:text-ink",
            )}
          >
            {opt.shortLabel}
          </button>
        );
      })}
    </div>
  );
}
