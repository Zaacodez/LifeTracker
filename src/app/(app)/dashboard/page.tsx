import type { Metadata } from "next";
import { formatDisplayDate, getGreetingForTimezone } from "@/lib/dates";
import { requireUser } from "@/lib/supabase/server";
import { DashboardWorkspace } from "@/modules/dashboard/components/dashboard-workspace";
import { getDashboardData } from "@/modules/dashboard/queries";
import { getCurrentProfile } from "@/modules/settings/queries";

export const metadata: Metadata = {
  title: "Dashboard",
};

export default async function DashboardPage() {
  const { supabase, user } = await requireUser();
  const profile = await getCurrentProfile(supabase, user.id);

  const timeZone = profile?.timezone ?? "UTC";
  const locale = profile?.locale ?? "en-US";
  const currency = profile?.currency ?? "USD";
  const displayName = profile?.full_name?.trim() || "there";
  const greeting = getGreetingForTimezone(timeZone);
  const dateLabel = formatDisplayDate(timeZone, new Date(), locale);

  const data = await getDashboardData(supabase, user.id, timeZone);

  return (
    <DashboardWorkspace
      greeting={greeting}
      displayName={displayName}
      dateLabel={dateLabel}
      currency={currency}
      locale={locale}
      data={data}
    />
  );
}
