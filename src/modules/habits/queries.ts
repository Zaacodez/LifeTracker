import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { evaluateHabitMetrics, type HabitMetrics } from "./service";

export type RoutineRow = Database["public"]["Tables"]["routines"]["Row"];
export type HabitRow = Database["public"]["Tables"]["habits"]["Row"];
export type HabitLogRow = Database["public"]["Tables"]["habit_logs"]["Row"];

export type HabitWithMetrics = HabitRow & {
  metrics: HabitMetrics;
};

export type HabitsWorkspaceData = {
  routines: RoutineRow[];
  habits: HabitWithMetrics[];
  goals: Array<{ id: string; title: string }>;
  todayDate: string;
  averageConsistency30d: number;
};

export async function getHabitsWorkspaceData(
  supabase: SupabaseClient<Database>,
  userId: string,
  todayDate: string,
): Promise<HabitsWorkspaceData> {
  const [routinesRes, habitsRes, logsRes, goalsRes] = await Promise.all([
    supabase
      .from("routines")
      .select("*")
      .eq("user_id", userId)
      .order("position", { ascending: true }),
    supabase
      .from("habits")
      .select("*")
      .eq("user_id", userId)
      .eq("is_archived", false)
      .order("created_at", { ascending: true }),
    supabase
      .from("habit_logs")
      .select("*")
      .eq("user_id", userId)
      .order("log_date", { ascending: false })
      .limit(1200),
    supabase
      .from("goals")
      .select("id, title")
      .eq("user_id", userId)
      .eq("status", "active"),
  ]);

  const logsByHabit = new Map<string, HabitLogRow[]>();
  for (const log of logsRes.data ?? []) {
    const arr = logsByHabit.get(log.habit_id) ?? [];
    arr.push(log);
    logsByHabit.set(log.habit_id, arr);
  }

  const habits: HabitWithMetrics[] = (habitsRes.data ?? []).map((h) => ({
    ...h,
    metrics: evaluateHabitMetrics(h, logsByHabit.get(h.id) ?? [], todayDate),
  }));

  const averageConsistency30d =
    habits.length > 0
      ? Math.round(
          habits.reduce((acc, h) => acc + h.metrics.consistency30dPct, 0) / habits.length,
        )
      : 0;

  return {
    routines: routinesRes.data ?? [],
    habits,
    goals: goalsRes.data ?? [],
    todayDate,
    averageConsistency30d,
  };
}
