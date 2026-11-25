"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, MoreHorizontal, X } from "lucide-react";
import { useLanguage } from "@/components/i18n/language-provider";
import { cn } from "@/lib/utils";
import { signOut } from "@/modules/auth/actions";
import { PRIMARY_NAV_ITEMS, SECONDARY_NAV_ITEMS } from "./nav-items";

const MOBILE_TABS = PRIMARY_NAV_ITEMS.filter((item) =>
  ["dashboard", "tasks", "finance", "habits"].includes(item.key),
);

const OVERFLOW_TABS = [
  ...PRIMARY_NAV_ITEMS.filter((item) => ["calendar", "goals", "reports"].includes(item.key)),
  ...SECONDARY_NAV_ITEMS,
];

export function MobileNav() {
  const pathname = usePathname();
  const { t } = useLanguage();
  const [moreOpen, setMoreOpen] = React.useState(false);

  return (
    <>
      {moreOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div
            aria-hidden="true"
            onClick={() => setMoreOpen(false)}
            className="fixed inset-0 bg-slate-900/35"
          />
          <div className="fixed inset-x-0 bottom-0 z-10 rounded-t-xl border-t border-border-hairline bg-surface p-4 pb-8 shadow-xl">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-sm font-semibold text-ink">{t.nav.moreModules}</span>
              <button
                type="button"
                aria-label="Close navigation menu"
                onClick={() => setMoreOpen(false)}
                className="rounded-md p-1.5 text-ink-muted hover:bg-subtle"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {OVERFLOW_TABS.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.key}
                    href={item.href}
                    onClick={() => setMoreOpen(false)}
                    className={cn(
                      "flex items-center gap-2.5 rounded-md border border-border-hairline px-3 py-2.5 text-sm font-medium",
                      active ? "bg-brand-subtle text-brand border-brand/30" : "text-ink-secondary",
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                    <span>{t.nav[item.key]}</span>
                  </Link>
                );
              })}
            </div>
            <form action={signOut} className="mt-3">
              <button
                type="submit"
                className="flex w-full items-center justify-center gap-2 rounded-md border border-border-hairline py-2.5 text-sm font-medium text-danger hover:bg-subtle cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
                <span>{t.nav.signOut}</span>
              </button>
            </form>
          </div>
        </div>
      )}

      <nav
        aria-label="Mobile bottom navigation"
        className="fixed inset-x-0 bottom-0 z-40 flex h-16 items-center justify-around border-t border-border-hairline bg-surface px-2 md:hidden"
      >
        {MOBILE_TABS.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.key}
              href={item.href}
              className={cn(
                "flex min-w-[56px] flex-col items-center justify-center gap-1 rounded-md py-1.5 text-[11px] font-medium",
                active ? "text-brand" : "text-ink-secondary",
              )}
            >
              <Icon className="h-5 w-5" strokeWidth={1.75} />
              <span>{t.nav[item.key]}</span>
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setMoreOpen(true)}
          className="flex min-w-[56px] flex-col items-center justify-center gap-1 rounded-md py-1.5 text-[11px] font-medium text-ink-secondary cursor-pointer"
        >
          <MoreHorizontal className="h-5 w-5" strokeWidth={1.75} />
          <span>{t.nav.more}</span>
        </button>
      </nav>
    </>
  );
}
