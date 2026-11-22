import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import {
  computeBudgetUsage,
  computeCashflowByWeek,
  computeMonthlyFinanceSummary,
  computeSpendingByCategory,
  type BudgetUsageItem,
  type CategorySpendingPoint,
  type MonthlyFinanceSummary,
  type WeeklyCashflowPoint,
} from "./service";

export type FinanceAccountRow = Database["public"]["Tables"]["finance_accounts"]["Row"];
export type FinanceCategoryRow = Database["public"]["Tables"]["finance_categories"]["Row"];
export type TransactionRow = Database["public"]["Tables"]["transactions"]["Row"];
export type BudgetRow = Database["public"]["Tables"]["budgets"]["Row"];
export type RecurringTxRow = Database["public"]["Tables"]["recurring_transactions"]["Row"];
export type SavingsGoalRow = Database["public"]["Tables"]["savings_goals"]["Row"];
export type DebtRow = Database["public"]["Tables"]["debts"]["Row"];

export type FinanceWorkspaceData = {
  monthDate: string; // YYYY-MM-01
  accounts: FinanceAccountRow[];
  categories: FinanceCategoryRow[];
  transactions: TransactionRow[];
  budgets: BudgetUsageItem[];
  recurring: RecurringTxRow[];
  savingsGoals: SavingsGoalRow[];
  debts: DebtRow[];
  goals: Array<{ id: string; title: string }>;
  summary: MonthlyFinanceSummary;
  weeklyCashflow: WeeklyCashflowPoint[];
  categorySpending: CategorySpendingPoint[];
};

export async function getFinanceWorkspaceData(
  supabase: SupabaseClient<Database>,
  userId: string,
  monthDate: string,
): Promise<FinanceWorkspaceData> {
  const monthPrefix = monthDate.slice(0, 7);

  const [accRes, catRes, txRes, budRes, recRes, savRes, debtRes, goalsRes] = await Promise.all([
    supabase
      .from("finance_accounts")
      .select("*")
      .eq("user_id", userId)
      .eq("is_archived", false)
      .order("created_at", { ascending: true }),
    supabase
      .from("finance_categories")
      .select("*")
      .eq("user_id", userId)
      .order("type", { ascending: true })
      .order("name", { ascending: true }),
    supabase
      .from("transactions")
      .select("*")
      .eq("user_id", userId)
      .order("occurred_on", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(250),
    supabase
      .from("budgets")
      .select("*")
      .eq("user_id", userId)
      .eq("month_date", monthDate),
    supabase
      .from("recurring_transactions")
      .select("*")
      .eq("user_id", userId)
      .order("next_run_date", { ascending: true }),
    supabase
      .from("savings_goals")
      .select("*")
      .eq("user_id", userId)
      .neq("status", "archived")
      .order("created_at", { ascending: false }),
    supabase
      .from("debts")
      .select("*")
      .eq("user_id", userId)
      .order("status", { ascending: true })
      .order("remaining_amount", { ascending: false }),
    supabase
      .from("goals")
      .select("id, title")
      .eq("user_id", userId)
      .eq("status", "active"),
  ]);

  const accounts = accRes.data ?? [];
  const categories = catRes.data ?? [];
  const transactions = txRes.data ?? [];
  const rawBudgets = budRes.data ?? [];

  return {
    monthDate,
    accounts,
    categories,
    transactions,
    budgets: computeBudgetUsage(rawBudgets, transactions, categories, monthPrefix),
    recurring: recRes.data ?? [],
    savingsGoals: savRes.data ?? [],
    debts: debtRes.data ?? [],
    goals: goalsRes.data ?? [],
    summary: computeMonthlyFinanceSummary(transactions, monthPrefix),
    weeklyCashflow: computeCashflowByWeek(transactions, monthPrefix),
    categorySpending: computeSpendingByCategory(transactions, categories, monthPrefix),
  };
}
