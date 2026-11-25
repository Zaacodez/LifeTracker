"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, PanelLeftClose, PanelLeftOpen, Settings } from "lucide-react";
import { useLanguage } from "@/components/i18n/language-provider";
import { BrandLogo } from "@/components/shared/brand-logo";
import { cn } from "@/lib/utils";
import { signOut } from "@/modules/auth/actions";
import { useUIStore } from "@/stores/ui-store";
import { PRIMARY_NAV_ITEMS } from "./nav-items";

type AppSidebarProps = {
  fullName: string;
  email: string;
};

function getInitials(fullName: string, email: string): string {
  const source = fullName.trim() || email;
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export function AppSidebar({ fullName, email }: AppSidebarProps) {
  const pathname = usePathname();
  const { sidebarCollapsed, toggleSidebar } = useUIStore();
  const { t } = useLanguage();
  const initials = getInitials(fullName, email);

  return (
    <aside
      aria-label="Primary sidebar navigation"
      className={cn(
        "hidden md:flex md:flex-col md:shrink-0 border-r border-border-hairline bg-surface transition-[width] duration-200",
        sidebarCollapsed ? "md:w-16" : "md:w-60",
      )}
    >
      <div
        className={cn(
          "flex h-14 items-center border-b border-border-hairline px-3.5",
          sidebarCollapsed ? "justify-center" : "justify-between",
        )}
      >
        <BrandLogo href="/dashboard" collapsed={sidebarCollapsed} />
        {!sidebarCollapsed && (
          <button
            type="button"
            onClick={toggleSidebar}
            aria-label={t.nav.collapseSidebar}
            className="rounded-md p-1.5 text-ink-muted hover:bg-subtle hover:text-ink transition-colors cursor-pointer"
          >
            <PanelLeftClose className="h-4 w-4" strokeWidth={1.75} />
          </button>
        )}
      </div>

      {sidebarCollapsed && (
        <div className="flex justify-center border-b border-border-hairline py-2">
          <button
            type="button"
            onClick={toggleSidebar}
            aria-label={t.nav.expandSidebar}
            className="rounded-md p-1.5 text-ink-muted hover:bg-subtle hover:text-ink transition-colors cursor-pointer"
          >
            <PanelLeftOpen className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>
      )}

      <nav className="flex-1 space-y-1 p-2.5 overflow-y-auto">
        {PRIMARY_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          const label = t.nav[item.key];
          return (
            <Link
              key={item.key}
              href={item.href}
              title={sidebarCollapsed ? label : undefined}
              className={cn(
                "flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] font-medium transition-colors",
                sidebarCollapsed && "justify-center px-0",
                active
                  ? "bg-brand-subtle text-brand"
                  : "text-ink-secondary hover:bg-subtle hover:text-ink",
              )}
            >
              <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={1.75} />
              {!sidebarCollapsed && <span>{label}</span>}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-border-hairline p-2.5 space-y-1">
        <Link
          href="/settings"
          title={sidebarCollapsed ? t.nav.settings : undefined}
          className={cn(
            "flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] font-medium transition-colors",
            sidebarCollapsed && "justify-center px-0",
            pathname === "/settings"
              ? "bg-brand-subtle text-brand"
              : "text-ink-secondary hover:bg-subtle hover:text-ink",
          )}
        >
          <Settings className="h-[18px] w-[18px] shrink-0" strokeWidth={1.75} />
          {!sidebarCollapsed && <span>{t.nav.settings}</span>}
        </Link>

        <div
          className={cn(
            "flex items-center gap-2.5 rounded-md px-2 py-2",
            sidebarCollapsed && "justify-center px-0",
          )}
        >
          <span
            aria-hidden="true"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-subtle border border-border-hairline text-xs font-semibold text-ink"
          >
            {initials}
          </span>
          {!sidebarCollapsed && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-medium text-ink">
                {fullName || "LifeTracker User"}
              </p>
              <p className="truncate text-[11px] text-ink-muted">{email}</p>
            </div>
          )}
          {!sidebarCollapsed && (
            <form action={signOut}>
              <button
                type="submit"
                aria-label={t.nav.signOut}
                title={t.nav.signOut}
                className="rounded-md p-1.5 text-ink-muted hover:bg-subtle hover:text-ink transition-colors cursor-pointer"
              >
                <LogOut className="h-4 w-4" strokeWidth={1.75} />
              </button>
            </form>
          )}
        </div>
      </div>
    </aside>
  );
}
