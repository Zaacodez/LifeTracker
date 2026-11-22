import type { Metadata } from "next";
import { getLocalDateString } from "@/lib/dates";
import { requireUser } from "@/lib/supabase/server";
import { HabitsWorkspace } from "@/modules/habits/components/habits-workspace";
import { getHabitsWorkspaceData } from "@/modules/habits/queries";
import { getCurrentProfile } from "@/modules/settings/queries";

export const metadata: Metadata = { title: "Habits" };

export default async function HabitsPage({
  searchParams,
}: {
  searchParams: Promise<{ new?: string }>;
}) {
  const [{ supabase, user }, params] = await Promise.all([requireUser(), searchParams]);
  const profile = await getCurrentProfile(supabase, user.id);
  const todayDate = getLocalDateString(new Date(), profile?.timezone ?? "UTC");
  const data = await getHabitsWorkspaceData(supabase, user.id, todayDate);

  return <HabitsWorkspace data={data} initialOpenCreate={params.new === "1"} />;
}
