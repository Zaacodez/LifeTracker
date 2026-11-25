import type { Metadata } from "next";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { getServerLanguage } from "@/lib/i18n/server";
import { requireUser } from "@/lib/supabase/server";
import { SettingsTabs } from "@/modules/settings/components/settings-tabs";
import { getCurrentProfile } from "@/modules/settings/queries";

export const metadata: Metadata = {
  title: "Settings",
};

export default async function SettingsPage() {
  const { supabase, user } = await requireUser();
  const profile = await getCurrentProfile(supabase, user.id);
  const lang = await getServerLanguage(profile?.locale);
  const t = getDictionary(lang);

  if (!profile) {
    return (
      <div className="rounded-lg border border-border-hairline bg-surface p-6 text-sm text-ink-secondary">
        {t.settings.profileMissing}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold tracking-tight text-ink">{t.settings.pageTitle}</h2>
        <p className="mt-1 text-sm text-ink-secondary">{t.settings.pageSubtitle}</p>
      </div>
      <SettingsTabs profile={profile} email={user.email ?? ""} />
    </div>
  );
}
