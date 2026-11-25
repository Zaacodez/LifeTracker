import { redirect } from "next/navigation";
import { LanguageProvider } from "@/components/i18n/language-provider";
import { AppShell } from "@/components/layout/app-shell";
import { getServerLanguage } from "@/lib/i18n/server";
import { requireUser } from "@/lib/supabase/server";
import { getCurrentProfile, getRecentNotifications } from "@/modules/settings/queries";
import { getActiveTimeEntry } from "@/modules/tasks/queries";

export const dynamic = "force-dynamic";

export default async function AuthenticatedAppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { supabase, user } = await requireUser();
  const [profile, notifications, activeTimer] = await Promise.all([
    getCurrentProfile(supabase, user.id),
    getRecentNotifications(supabase, user.id, 10),
    getActiveTimeEntry(supabase, user.id),
  ]);

  if (profile && !profile.onboarding_completed) {
    redirect("/onboarding");
  }

  const initialLang = await getServerLanguage(profile?.locale);

  return (
    <LanguageProvider initialLang={initialLang}>
      <AppShell
        profile={profile}
        email={user.email ?? ""}
        notifications={notifications}
        activeTimer={activeTimer}
      >
        {children}
      </AppShell>
    </LanguageProvider>
  );
}
