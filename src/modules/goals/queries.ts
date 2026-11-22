import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { computeGoalProgress } from "./service";

export type GoalRow = Database["public"]["Tables"]["goals"]["Row"];
export type MilestoneRow = Database["public"]["Tables"]["goal_milestones"]["Row"];

export type GoalWithDetails = GoalRow & {
  milestones: MilestoneRow[];
  linkedTaskCount: number;
  doneTaskCount: number;
  linkedHabitCount: number;
  linkedSavingsCount: number;
  computedProgress: number;
};

export async function getGoalsWorkspaceData(
  supabase: SupabaseClient<Database>,
  userId: string,
): Promise<GoalWithDetails[]> {
  const [goalsRes, msRes, tasksRes, habitsRes, savingsRes] = await Promise.all([
    supabase
      .from("goals")
      .select("*")
      .eq("user_id", userId)
      .order("status", { ascending: true })
      .order("target_date", { ascending: true }),
    supabase
      .from("goal_milestones")
      .select("*")
      .eq("user_id", userId)
      .order("position", { ascending: true }),
    supabase
      .from("tasks")
      .select("id, goal_id, status")
      .eq("user_id", userId)
      .not("goal_id", "is", null),
    supabase
      .from("habits")
      .select("id, goal_id")
      .eq("user_id", userId)
      .eq("is_archived", false)
      .not("goal_id", "is", null),
    supabase
      .from("savings_goals")
      .select("id, goal_id, current_amount, target_amount")
      .eq("user_id", userId)
      .not("goal_id", "is", null),
  ]);

  const msByGoal = new Map<string, MilestoneRow[]>();
  for (const ms of msRes.data ?? []) {
    const arr = msByGoal.get(ms.goal_id) ?? [];
    arr.push(ms);
    msByGoal.set(ms.goal_id, arr);
  }

  const tasksByGoal = new Map<string, Array<{ status: string }>>();
  for (const t of tasksRes.data ?? []) {
    if (!t.goal_id) continue;
    const arr = tasksByGoal.get(t.goal_id) ?? [];
    arr.push({ status: t.status });
    tasksByGoal.set(t.goal_id, arr);
  }

  const habitCountByGoal = new Map<string, number>();
  for (const h of habitsRes.data ?? []) {
    if (!h.goal_id) continue;
    habitCountByGoal.set(h.goal_id, (habitCountByGoal.get(h.goal_id) ?? 0) + 1);
  }

  const savingsByGoal = new Map<string, Array<{ current_amount: string; target_amount: string }>>();
  for (const s of savingsRes.data ?? []) {
    if (!s.goal_id) continue;
    const arr = savingsByGoal.get(s.goal_id) ?? [];
    arr.push({ current_amount: s.current_amount, target_amount: s.target_amount });
    savingsByGoal.set(s.goal_id, arr);
  }

  return (goalsRes.data ?? []).map((goal) => {
    const milestones = msByGoal.get(goal.id) ?? [];
    const linkedTasks = tasksByGoal.get(goal.id) ?? [];
    const linkedSavings = savingsByGoal.get(goal.id) ?? [];
    const computedProgress = computeGoalProgress({
      progress_mode: goal.progress_mode,
      manual_progress: goal.manual_progress,
      milestones,
      linkedTasks,
      linkedSavings,
    });

    return {
      ...goal,
      milestones,
      linkedTaskCount: linkedTasks.length,
      doneTaskCount: linkedTasks.filter((t) => t.status === "done").length,
      linkedHabitCount: habitCountByGoal.get(goal.id) ?? 0,
      linkedSavingsCount: linkedSavings.length,
      computedProgress,
    };
  });
}
