import type { Metadata } from "next";
import { requireUser } from "@/lib/supabase/server";
import { TasksWorkspace } from "@/modules/tasks/components/tasks-workspace";
import { getTasksWorkspaceData } from "@/modules/tasks/queries";

export const metadata: Metadata = { title: "Tasks" };

export default async function TasksPage({
  searchParams,
}: {
  searchParams: Promise<{ new?: string }>;
}) {
  const [{ supabase, user }, params] = await Promise.all([requireUser(), searchParams]);
  const data = await getTasksWorkspaceData(supabase, user.id);

  return <TasksWorkspace initialData={data} initialOpenCreate={params.new === "1"} />;
}
