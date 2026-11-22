import type { Metadata } from "next";
import { getLocalDateString, getMonthStartDate } from "@/lib/dates";
import { requireUser } from "@/lib/supabase/server";
import { FinanceWorkspace } from "@/modules/finance/components/finance-workspace";
import { getFinanceWorkspaceData } from "@/modules/finance/queries";
import { getCurrentProfile } from "@/modules/settings/queries";

export const metadata: Metadata = { title: "Finance" };

export default async function FinancePage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string; new?: string }>;
}) {
  const [{ supabase, user }, params] = await Promise.all([requireUser(), searchParams]);
  const profile = await getCurrentProfile(supabase, user.id);
  const timeZone = profile?.timezone ?? "UTC";
  const currency = profile?.currency ?? "USD";
  const locale = profile?.locale ?? "en-US";
  const todayDate = getLocalDateString(new Date(), timeZone);
  const monthDate =
    params.month && /^\d{4}-\d{2}$/.test(params.month)
      ? `${params.month}-01`
      : getMonthStartDate(new Date(), timeZone);

  const data = await getFinanceWorkspaceData(supabase, user.id, monthDate);

  return (
    <FinanceWorkspace
      data={data}
      currency={currency}
      locale={locale}
      todayDate={todayDate}
      initialOpenCreate={params.new === "1"}
    />
  );
}
