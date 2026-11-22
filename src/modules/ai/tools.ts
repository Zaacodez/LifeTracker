import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getLocalDateString, getLocalDayBoundsUtc, getMonthStartDate } from "@/lib/dates";
import { formatCurrency, parseMoneyToCents, parseSignedMoneyToCents, sumCents } from "@/lib/money";
import type { Database, Json } from "@/lib/supabase/database.types";
import { getCalendarWindowData } from "@/modules/calendar/queries";
import { getFinanceWorkspaceData } from "@/modules/finance/queries";
import { getGoalsWorkspaceData } from "@/modules/goals/queries";
import { getHabitsWorkspaceData } from "@/modules/habits/queries";
import { getTasksWorkspaceData } from "@/modules/tasks/queries";
import { aiActionTypeSchema, validateProposalPayload } from "./schema";

export type VerifiedToolResult = {
  toolName: string;
  label: string;
  verifiedData: Record<string, unknown>;
};

export type CreatedProposalCard = {
  proposalId: string;
  actionType: string;
  summary: string;
  payload: Record<string, unknown>;
  expiresAt: string;
  status: "pending";
};

export type ToolExecutionContext = {
  supabase: SupabaseClient<Database>;
  userId: string;
  conversationId: string;
  timeZone: string;
  currency: string;
  locale: string;
};

export async function executeAllowlistedTool(
  toolName: string,
  rawArgs: Record<string, unknown>,
  ctx: ToolExecutionContext,
): Promise<{
  result: Record<string, unknown>;
  verifiedCard?: VerifiedToolResult;
  proposalCard?: CreatedProposalCard;
}> {
  const todayDate = getLocalDateString(new Date(), ctx.timeZone);
  const defaultMonthDate = getMonthStartDate(new Date(), ctx.timeZone);

  switch (toolName) {
    case "get_monthly_finance_summary": {
      const monthArg = typeof rawArgs.month === "string" && /^\d{4}-\d{2}$/.test(rawArgs.month)
        ? `${rawArgs.month}-01`
        : defaultMonthDate;
      const fin = await getFinanceWorkspaceData(ctx.supabase, ctx.userId, monthArg);
      const netWorthCents = sumCents(
        fin.accounts.map((a) => parseSignedMoneyToCents(a.current_balance)),
      );
      const data = {
        month: monthArg.slice(0, 7),
        income: formatCurrency(fin.summary.incomeCents, ctx.currency, ctx.locale),
        spending: formatCurrency(fin.summary.expenseCents, ctx.currency, ctx.locale),
        netCashflow: formatCurrency(fin.summary.netCents, ctx.currency, ctx.locale),
        savingsRatePct: `${fin.summary.savingsRatePct}%`,
        netWalletBalance: formatCurrency(netWorthCents, ctx.currency, ctx.locale),
        walletsCount: fin.accounts.length,
      };
      return {
        result: data,
        verifiedCard: {
          toolName,
          label: `Monthly Finance (${monthArg.slice(0, 7)})`,
          verifiedData: data,
        },
      };
    }

    case "get_spending_by_category": {
      const monthDate =
        typeof rawArgs.startDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(rawArgs.startDate)
          ? `${rawArgs.startDate.slice(0, 7)}-01`
          : defaultMonthDate;
      const fin = await getFinanceWorkspaceData(ctx.supabase, ctx.userId, monthDate);
      const categories = fin.categorySpending.map((c) => ({
        category: c.name,
        spent: formatCurrency(c.cents, ctx.currency, ctx.locale),
        sharePct: `${c.pct}%`,
      }));
      const data = { month: monthDate.slice(0, 7), categories };
      return {
        result: data,
        verifiedCard: {
          toolName,
          label: `Category Spending (${monthDate.slice(0, 7)})`,
          verifiedData: data,
        },
      };
    }

    case "get_budget_status": {
      const monthDate =
        typeof rawArgs.month === "string" && /^\d{4}-\d{2}$/.test(rawArgs.month)
          ? `${rawArgs.month}-01`
          : defaultMonthDate;
      const fin = await getFinanceWorkspaceData(ctx.supabase, ctx.userId, monthDate);
      const budgets = fin.budgets.map((b) => ({
        category: b.categoryName,
        spent: formatCurrency(b.spentCents, ctx.currency, ctx.locale),
        limit: formatCurrency(b.limitCents, ctx.currency, ctx.locale),
        pctUsed: `${b.pctUsed}%`,
        status: b.status,
      }));
      const data = { month: monthDate.slice(0, 7), budgets };
      return {
        result: data,
        verifiedCard: {
          toolName,
          label: `Monthly Budgets (${monthDate.slice(0, 7)})`,
          verifiedData: data,
        },
      };
    }

    case "get_savings_and_debts": {
      const fin = await getFinanceWorkspaceData(ctx.supabase, ctx.userId, defaultMonthDate);
      const data = {
        savingsGoals: fin.savingsGoals.map((s) => ({
          name: s.name,
          current: formatCurrency(parseMoneyToCents(s.current_amount), ctx.currency, ctx.locale),
          target: formatCurrency(parseMoneyToCents(s.target_amount), ctx.currency, ctx.locale),
        })),
        activeDebts: fin.debts
          .filter((d) => d.status === "active")
          .map((d) => ({
            name: d.name,
            remaining: formatCurrency(parseMoneyToCents(d.remaining_amount), ctx.currency, ctx.locale),
            apr: `${d.interest_rate_apr}%`,
          })),
      };
      return {
        result: data,
        verifiedCard: {
          toolName,
          label: "Savings & Debts Snapshot",
          verifiedData: data,
        },
      };
    }

    case "get_tasks_overview": {
      const ws = await getTasksWorkspaceData(ctx.supabase, ctx.userId);
      const statusFilter = typeof rawArgs.status === "string" ? rawArgs.status : null;
      const filtered = statusFilter ? ws.tasks.filter((t) => t.status === statusFilter) : ws.tasks;
      const nowMs = Date.now();
      const openTasks = filtered.filter((t) => t.status !== "done");
      const overdue = openTasks.filter((t) => t.due_at && new Date(t.due_at).getTime() < nowMs);
      const data = {
        totalTasks: filtered.length,
        openCount: openTasks.length,
        doneCount: filtered.filter((t) => t.status === "done").length,
        overdueCount: overdue.length,
        highPriorityOpen: openTasks
          .filter((t) => t.priority === "urgent" || t.priority === "high")
          .slice(0, 8)
          .map((t) => ({
            title: t.title,
            priority: t.priority,
            status: t.status,
            dueAt: t.due_at?.slice(0, 10) ?? null,
          })),
      };
      return {
        result: data,
        verifiedCard: {
          toolName,
          label: "Tasks & Priorities Overview",
          verifiedData: data,
        },
      };
    }

    case "get_habit_consistency": {
      const habitsData = await getHabitsWorkspaceData(ctx.supabase, ctx.userId, todayDate);
      const data = {
        averageConsistency30dPct: `${habitsData.averageConsistency30d}%`,
        habits: habitsData.habits.map((h) => ({
          name: h.name,
          consistency30dPct: `${h.metrics.consistency30dPct}%`,
          streakDays: h.metrics.currentStreak,
          graceRemainingThisWeek: h.metrics.graceDaysRemainingThisWeek,
          todayStatus: h.metrics.todayStatus,
        })),
      };
      return {
        result: data,
        verifiedCard: {
          toolName,
          label: "Habit Consistency (30d)",
          verifiedData: data,
        },
      };
    }

    case "get_goals_progress": {
      const goals = await getGoalsWorkspaceData(ctx.supabase, ctx.userId);
      const data = {
        activeGoalsCount: goals.filter((g) => g.status === "active").length,
        goals: goals
          .filter((g) => g.status === "active")
          .map((g) => ({
            title: g.title,
            horizon: g.horizon,
            progressMode: g.progress_mode,
            progressPct: `${g.computedProgress}%`,
            targetDate: g.target_date,
          })),
      };
      return {
        result: data,
        verifiedCard: {
          toolName,
          label: "Active Goals Progress",
          verifiedData: data,
        },
      };
    }

    case "get_calendar_window": {
      const startDate =
        typeof rawArgs.startDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(rawArgs.startDate)
          ? rawArgs.startDate
          : todayDate;
      const endDate =
        typeof rawArgs.endDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(rawArgs.endDate)
          ? rawArgs.endDate
          : new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10);

      const { startUtc } = getLocalDayBoundsUtc(startDate, ctx.timeZone);
      const { endUtc } = getLocalDayBoundsUtc(endDate, ctx.timeZone);
      const items = await getCalendarWindowData(
        ctx.supabase,
        ctx.userId,
        startUtc,
        endUtc,
        ctx.timeZone,
      );

      const data = {
        window: `${startDate} to ${endDate}`,
        itemCount: items.length,
        upcoming: items.slice(0, 15).map((item) => ({
          date: item.localDate,
          layer: item.layer,
          title: item.title,
          time: item.isAllDay ? "All day" : item.startsAt.slice(11, 16),
        })),
      };
      return {
        result: data,
        verifiedCard: {
          toolName,
          label: `Schedule (${startDate} – ${endDate})`,
          verifiedData: data,
        },
      };
    }

    case "propose_action": {
      const actionTypeParsed = aiActionTypeSchema.safeParse(rawArgs.actionType);
      const summary = typeof rawArgs.summary === "string" ? rawArgs.summary.trim() : "";
      const payloadRaw = rawArgs.payloadJson;

      if (!actionTypeParsed.success || !summary) {
        return { result: { error: "Invalid actionType or summary for proposal." } };
      }

      let parsedJson: unknown;
      try {
        parsedJson = typeof payloadRaw === "string" ? JSON.parse(payloadRaw) : payloadRaw;
      } catch {
        return { result: { error: "payloadJson must be valid JSON." } };
      }

      const payloadCheck = validateProposalPayload(actionTypeParsed.data, parsedJson);
      if (!payloadCheck.success) {
        return {
          result: {
            error: "Proposal payload failed schema validation.",
            issues: payloadCheck.error.issues.map((i) => i.message),
          },
        };
      }

      const expiresAt = new Date(Date.now() + 15 * 60_000).toISOString();
      const { data: created, error } = await ctx.supabase
        .from("ai_action_proposals")
        .insert({
          user_id: ctx.userId,
          conversation_id: ctx.conversationId,
          action_type: actionTypeParsed.data,
          summary,
          payload: payloadCheck.data as Json,
          status: "pending",
          expires_at: expiresAt,
        })
        .select("id, action_type, summary, payload, expires_at")
        .single();

      if (error || !created) {
        return { result: { error: "Failed to persist pending action proposal." } };
      }

      const proposalCard: CreatedProposalCard = {
        proposalId: created.id,
        actionType: created.action_type,
        summary: created.summary,
        payload: created.payload as Record<string, unknown>,
        expiresAt: created.expires_at,
        status: "pending",
      };

      return {
        result: {
          status: "pending_user_confirmation",
          proposalId: created.id,
          summary: created.summary,
        },
        proposalCard,
      };
    }

    default:
      return { result: { error: `Unknown tool "${toolName}" rejected.` } };
  }
}
