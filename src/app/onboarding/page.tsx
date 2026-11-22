import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { BrandLogo } from "@/components/shared/brand-logo";
import { requireUser } from "@/lib/supabase/server";
import { OnboardingWizard } from "@/modules/auth/components/onboarding-wizard";
import { getCurrentProfile } from "@/modules/settings/queries";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Workspace Setup",
};

export default async function OnboardingPage() {
  const { supabase, user } = await requireUser();
  const profile = await getCurrentProfile(supabase, user.id);

  if (profile?.onboarding_completed) {
    redirect("/dashboard");
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-canvas px-4 py-12">
      <div className="mb-6">
        <BrandLogo href="/" />
      </div>
      <OnboardingWizard
        initialName={profile?.full_name || (user.user_metadata?.full_name as string | undefined) || ""}
        initialTimezone={profile?.timezone || "UTC"}
        initialCurrency={profile?.currency || "USD"}
      />
    </div>
  );
}
