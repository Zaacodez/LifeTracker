import type { Metadata } from "next";
import { requireUser } from "@/lib/supabase/server";
import { GoalsWorkspace } from "@/modules/goals/components/goals-workspace";
import { getGoalsWorkspaceData } from "@/modules/goals/queries";

export const metadata: Metadata = { title: "Goals" };

export default async function GoalsPage() {
  const { supabase, user } = await requireUser();
  const goals = await getGoalsWorkspaceData(supabase, user.id);

  return <GoalsWorkspace goals={goals} />;
}
