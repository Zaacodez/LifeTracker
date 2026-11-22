import type { Metadata } from "next";
import { requireUser } from "@/lib/supabase/server";
import { ReportsWorkspace } from "@/modules/reports/components/reports-workspace";
import { getReportsData } from "@/modules/reports/queries";
import { getCurrentProfile } from "@/modules/settings/queries";

export const metadata: Metadata = { title: "Reports" };

export default async function ReportsPage() {
  const { supabase, user } = await requireUser();
  const profile = await getCurrentProfile(supabase, user.id);

  const timeZone = profile?.timezone ?? "UTC";
  const currency = profile?.currency ?? "USD";
  const locale = profile?.locale ?? "en-US";
  const data = await getReportsData(supabase, user.id, timeZone);

  return <ReportsWorkspace data={data} currency={currency} locale={locale} />;
}
