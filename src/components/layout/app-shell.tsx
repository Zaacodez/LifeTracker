import { Info } from "lucide-react";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { getServerLanguage } from "@/lib/i18n/server";
import type { UserNotification, UserProfile } from "@/modules/settings/queries";
import type { ActiveTimerInfo } from "@/modules/tasks/queries";
import { AiDrawer } from "./ai-drawer";
import { AppSidebar } from "./app-sidebar";
import { CommandPalette } from "./command-palette";
import { MobileNav } from "./mobile-nav";
import { TopBar } from "./top-bar";

type AppShellProps = {
  profile: UserProfile | null;
  email: string;
  notifications: UserNotification[];
  activeTimer: ActiveTimerInfo | null;
  children: React.ReactNode;
};

export async function AppShell({
  profile,
  email,
  notifications,
  activeTimer,
  children,
}: AppShellProps) {
  const fullName = profile?.full_name || "Alex Morgan";
  const isDemo = Boolean(profile?.is_demo);
  const lang = await getServerLanguage(profile?.locale);
  const t = getDictionary(lang);

  return (
    <div className="flex min-h-screen bg-canvas text-ink">
      <AppSidebar fullName={fullName} email={email} />

      <div className="flex min-w-0 flex-1 flex-col">
        {isDemo && (
          <div className="flex items-center justify-center gap-2 border-b border-border-hairline bg-brand-subtle px-4 py-1.5 text-xs font-medium text-brand">
            <Info className="h-3.5 w-3.5 shrink-0" />
            <span>{t.nav.demoBanner}</span>
          </div>
        )}

        <TopBar notifications={notifications} activeTimer={activeTimer} />

        <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 pb-24 md:px-6 md:pb-8">
          {children}
        </main>
      </div>

      <MobileNav />
      <CommandPalette />
      <AiDrawer />
    </div>
  );
}
