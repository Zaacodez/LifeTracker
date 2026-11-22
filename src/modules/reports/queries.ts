import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getLocalDateString, getMonthStartDate } from "@/lib/dates";
import type { Database } from "@/lib/supabase/database.types";
import { computeMonthlyFinanceSummary, computeSpendingByCategory } from "@/modules/finance/service";
import { getGoalsWorkspaceData } from "@/modules/goals/queries";
import { getHabitsWorkspaceData } from "@/modules/habits/queries";
import { shiftMonthPrefix } from "./service";

export type MonthlyTrendPoint = {
  month: string;
  income: number;
  expense: number;
  net: number;
};

export type ReportsData = {
  currentMonth: string;
  previousMonth: string;
  currentFinance: ReturnType<typeof computeMonthlyFinanceSummary>;
  previousFinance: ReturnType<typeof computeMonthlyFinanceSummary>;
  sixMonthTrend: MonthlyTrendPoint[];
  categoryBreakdown: ReturnType<typeof computeSpendingByCategory>;
  tasksCompletedThisMonth: number;
  tasksTotalActive: number;
  focusHoursThisMonth: number;
  habitConsistency30d: number;
  goalsCompletedCount: number;
  goalsActiveCount: number;
  avgActiveGoalProgress: number;
};

export async function getReportsData(
  supabase: SupabaseClient<Database>,
  userId: string,
  timeZone: string,
): Promise<ReportsData> {
  const now = new Date();
  const todayDate = getLocalDateString(now, timeZone);
  const currentMonth = getMonthStartDate(now, timeZone).slice(0, 7);
  const previousMonth = shiftMonthPrefix(currentMonth, -1);
  const sixMonthsStart = `${shiftMonthPrefix(currentMonth, -5)}-01`;

  const [txRes, catRes, tasksRes, timeRes, habitsWs, goalsList] = await Promise.all([
    supabase
      .from("transactions")
      .select("type, amount, occurred_on, category_id")
      .eq("user_id", userId)
      .gte("occurred_on", sixMonthsStart),
    supabase.from("finance_categories").select("id, name, color, type").eq("user_id", userId),
    supabase
      .from("tasks")
      .select("id, status, completed_at")
      .eq("user_id", userId)
      .neq("status", "archived"),
    supabase
      .from("time_entries")
      .select("duration_seconds, started_at")
      .eq("user_id", userId)
      .gte("started_at", `${currentMonth}-01T00:00:00Z`),
    getHabitsWorkspaceData(supabase, userId, todayDate),
    getGoalsWorkspaceData(supabase, userId),
  ]);

  const txs = txRes.data ?? [];
  const cats = catRes.data ?? [];

  const currentFinance = computeMonthlyFinanceSummary(txs, currentMonth);
  const previousFinance = computeMonthlyFinanceSummary(txs, previousMonth);
  const categoryBreakdown = computeSpendingByCategory(txs, cats, currentMonth);

  const sixMonthTrend: MonthlyTrendPoint[] = Array.from({ length: 6 }, (_, i) => {
    const m = shiftMonthPrefix(currentMonth, i - 5);
    const s = computeMonthlyFinanceSummary(txs, m);
    return {
      month: m,
      income: s.incomeCents / 100,
      expense: s.expenseCents / 100,
      net: s.netCents / 100,
    };
  });

  const tasks = tasksRes.data ?? [];
  const tasksCompletedThisMonth = tasks.filter(
    (t) => t.status === "done" && t.completed_at && t.completed_at.startsWith(currentMonth),
  ).length;

  const focusSeconds = (timeRes.data ?? []).reduce(
    (acc, item) => acc + (item.duration_seconds ?? 0),
    0,
  );

  const activeGoals = goalsList.filter((g) => g.status === "active");
  const completedGoals = goalsList.filter((g) => g.status === "completed");
  const avgActiveGoalProgress =
    activeGoals.length > 0
      ? Math.round(
          activeGoals.reduce((acc, g) => acc + g.computedProgress, 0) / activeGoals.length,
        )
      : 0;

  return {
    currentMonth,
    previousMonth,
    currentFinance,
    previousFinance,
    sixMonthTrend,
    categoryBreakdown,
    tasksCompletedThisMonth,
    tasksTotalActive: tasks.length,
    focusHoursThisMonth: Math.round((focusSeconds / 3600) * 10) / 10,
    habitConsistency30d: habitsWs.averageConsistency30d,
    goalsCompletedCount: completedGoals.length,
    goalsActiveCount: activeGoals.length,
    avgActiveGoalProgress,
  };
}
