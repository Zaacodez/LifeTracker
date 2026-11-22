import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getLocalDateString, getLocalDayBoundsUtc, getMonthStartDate } from "@/lib/dates";
import { parseSignedMoneyToCents, sumCents } from "@/lib/money";
import type { Database } from "@/lib/supabase/database.types";
import { getCalendarWindowData, type ProjectedCalendarItem } from "@/modules/calendar/queries";
import { getFinanceWorkspaceData } from "@/modules/finance/queries";
import type { BudgetUsageItem, MonthlyFinanceSummary, WeeklyCashflowPoint } from "@/modules/finance/service";
import { getGoalsWorkspaceData, type GoalWithDetails } from "@/modules/goals/queries";
import { getHabitsWorkspaceData, type HabitWithMetrics } from "@/modules/habits/queries";
import { getTasksWorkspaceData, type TaskWithRelations } from "@/modules/tasks/queries";

export type DashboardWidgetLayout = Database["public"]["Tables"]["dashboard_layouts"]["Row"];

export type DashboardData = {
  todayDate: string;
  monthDate: string;
  layouts: DashboardWidgetLayout[];
  tasks: TaskWithRelations[];
  openTasksCount: number;
  doneTasksCount: number;
  totalWalletCents: number;
  financeSummary: MonthlyFinanceSummary;
  weeklyCashflow: WeeklyCashflowPoint[];
  budgetAlerts: BudgetUsageItem[];
  habits: HabitWithMetrics[];
  averageConsistency30d: number;
  goals: GoalWithDetails[];
  averageGoalProgress: number;
  upcomingSchedule: ProjectedCalendarItem[];
  dailyInsight: {
    narrative: string;
    suggestions: string[];
    factualSummary: Record<string, unknown>;
  } | null;
};

export async function getDashboardData(
  supabase: SupabaseClient<Database>,
  userId: string,
  timeZone: string,
): Promise<DashboardData> {
  const now = new Date();
  const todayDate = getLocalDateString(now, timeZone);
  const monthDate = getMonthStartDate(now, timeZone);
  const { startUtc } = getLocalDayBoundsUtc(todayDate, timeZone);
  const windowEndUtc = new Date(startUtc.getTime() + 48 * 3600_000);

  const [layoutsRes, tasksWs, finWs, habitsWs, goalsList, upcoming, insightRes] = await Promise.all([
    supabase
      .from("dashboard_layouts")
      .select("*")
      .eq("user_id", userId)
      .order("position", { ascending: true }),
    getTasksWorkspaceData(supabase, userId),
    getFinanceWorkspaceData(supabase, userId, monthDate),
    getHabitsWorkspaceData(supabase, userId, todayDate),
    getGoalsWorkspaceData(supabase, userId),
    getCalendarWindowData(supabase, userId, startUtc, windowEndUtc, timeZone),
    supabase
      .from("ai_daily_insights")
      .select("*")
      .eq("user_id", userId)
      .eq("insight_date", todayDate)
      .maybeSingle(),
  ]);

  const activeGoals = goalsList.filter((g) => g.status === "active");
  const averageGoalProgress =
    activeGoals.length > 0
      ? Math.round(
          activeGoals.reduce((acc, g) => acc + g.computedProgress, 0) / activeGoals.length,
        )
      : 0;

  const totalWalletCents = sumCents(
    finWs.accounts.map((a) => parseSignedMoneyToCents(a.current_balance)),
  );

  const insight = insightRes.data;

  return {
    todayDate,
    monthDate,
    layouts: layoutsRes.data ?? [],
    tasks: tasksWs.tasks,
    openTasksCount: tasksWs.tasks.filter((t) => t.status !== "done").length,
    doneTasksCount: tasksWs.tasks.filter((t) => t.status === "done").length,
    totalWalletCents,
    financeSummary: finWs.summary,
    weeklyCashflow: finWs.weeklyCashflow,
    budgetAlerts: finWs.budgets.filter((b) => b.status !== "normal"),
    habits: habitsWs.habits,
    averageConsistency30d: habitsWs.averageConsistency30d,
    goals: activeGoals,
    averageGoalProgress,
    upcomingSchedule: upcoming.slice(0, 6),
    dailyInsight: insight
      ? {
          narrative: insight.narrative,
          suggestions: Array.isArray(insight.suggestions)
            ? (insight.suggestions as string[])
            : [],
          factualSummary:
            insight.factual_summary && typeof insight.factual_summary === "object"
              ? (insight.factual_summary as Record<string, unknown>)
              : {},
        }
      : null,
  };
}
