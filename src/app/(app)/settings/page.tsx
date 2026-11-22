import type { Metadata } from "next";
import { requireUser } from "@/lib/supabase/server";
import { SettingsTabs } from "@/modules/settings/components/settings-tabs";
import { getCurrentProfile } from "@/modules/settings/queries";

export const metadata: Metadata = {
  title: "Settings",
};

export default async function SettingsPage() {
  const { supabase, user } = await requireUser();
  const profile = await getCurrentProfile(supabase, user.id);

  if (!profile) {
    return (
      <div className="rounded-lg border border-border-hairline bg-surface p-6 text-sm text-ink-secondary">
        Profile record not initialized yet. Sign out and sign back in or run database migrations.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold tracking-tight text-ink">Settings & Personalization</h2>
        <p className="mt-1 text-sm text-ink-secondary">
          Manage your profile, timezone, base currency, theme, notifications, and account security.
        </p>
      </div>
      <SettingsTabs profile={profile} email={user.email ?? ""} />
    </div>
  );
}
