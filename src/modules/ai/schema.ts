import { z } from "zod";
import { MONEY_REGEX } from "@/lib/money";

export const chatRequestSchema = z.object({
  conversationId: z.string().uuid().optional(),
  message: z.string().trim().min(1, "Enter a message").max(2000, "Message exceeds 2000 characters"),
  contextModule: z.string().max(40).optional(),
});

export const aiActionTypeSchema = z.enum([
  "create_task",
  "create_calendar_event",
  "create_habit",
  "upsert_budget",
]);

export const createTaskProposalPayloadSchema = z.object({
  title: z.string().trim().min(1).max(240),
  description: z.string().max(2000).default(""),
  priority: z.enum(["low", "medium", "high", "urgent"]).default("medium"),
  dueAt: z.string().datetime().nullable().optional(),
});

export const createCalendarEventProposalPayloadSchema = z
  .object({
    title: z.string().trim().min(1).max(160),
    startsAt: z.string().datetime(),
    endsAt: z.string().datetime(),
    category: z.enum(["work", "personal", "health", "finance", "reminder", "other"]).default("work"),
    description: z.string().max(1000).default(""),
  })
  .refine((d) => new Date(d.endsAt) > new Date(d.startsAt), {
    message: "endsAt must be after startsAt",
  });

export const createHabitProposalPayloadSchema = z.object({
  name: z.string().trim().min(1).max(120),
  category: z
    .enum(["health", "mindfulness", "learning", "productivity", "finance", "other"])
    .default("health"),
  frequencyType: z.enum(["daily", "weekly_target", "custom_days"]).default("daily"),
  graceDaysPerWeek: z.number().int().min(0).max(3).default(1),
});

export const upsertBudgetProposalPayloadSchema = z.object({
  categoryName: z.string().trim().min(1).max(60),
  monthDate: z.string().regex(/^\d{4}-\d{2}-01$/),
  limitAmount: z
    .string()
    .trim()
    .refine((v) => MONEY_REGEX.test(v) && Number(v) > 0, "limitAmount must be positive numeric"),
  alertThresholdPct: z.number().int().min(1).max(100).default(80),
});

export type AiActionType = z.infer<typeof aiActionTypeSchema>;

export function validateProposalPayload(actionType: AiActionType, payload: unknown) {
  switch (actionType) {
    case "create_task":
      return createTaskProposalPayloadSchema.safeParse(payload);
    case "create_calendar_event":
      return createCalendarEventProposalPayloadSchema.safeParse(payload);
    case "create_habit":
      return createHabitProposalPayloadSchema.safeParse(payload);
    case "upsert_budget":
      return upsertBudgetProposalPayloadSchema.safeParse(payload);
  }
}

export type ToolSpecDescriptor = {
  name: string;
  description: string;
  parameters: {
    type: "OBJECT";
    properties: Record<string, { type: "STRING" | "INTEGER" | "OBJECT"; description: string }>;
    required?: string[];
  };
};

/**
 * Canonical allowlisted tool registry exposed to Gemini.
 * SECURITY INVARIANT: userId / user_id is NEVER declared in any tool parameter.
 * Identity is bound strictly on the server from the verified Supabase session.
 */
export const AI_TOOL_SPECS: readonly ToolSpecDescriptor[] = [
  {
    name: "get_monthly_finance_summary",
    description:
      "Read-only: Fetch the authenticated user's exact monthly income, expense, net cashflow, savings rate, and wallet balances.",
    parameters: {
      type: "OBJECT",
      properties: {
        month: { type: "STRING", description: "Month in YYYY-MM format (optional; defaults to current month)." },
      },
    },
  },
  {
    name: "get_spending_by_category",
    description:
      "Read-only: Fetch exact spending totals grouped by expense category over a date range.",
    parameters: {
      type: "OBJECT",
      properties: {
        startDate: { type: "STRING", description: "Start date YYYY-MM-DD" },
        endDate: { type: "STRING", description: "End date YYYY-MM-DD" },
      },
    },
  },
  {
    name: "get_budget_status",
    description: "Read-only: Fetch monthly budget limits, spent amounts, and warning/exceeded statuses.",
    parameters: {
      type: "OBJECT",
      properties: {
        month: { type: "STRING", description: "Month in YYYY-MM format (optional)." },
      },
    },
  },
  {
    name: "get_savings_and_debts",
    description: "Read-only: Fetch savings goals progress and active debt remaining balances.",
    parameters: {
      type: "OBJECT",
      properties: {},
    },
  },
  {
    name: "get_tasks_overview",
    description: "Read-only: Fetch open tasks, overdue tasks, high-priority items, and tracked focus minutes.",
    parameters: {
      type: "OBJECT",
      properties: {
        status: { type: "STRING", description: "Optional filter: todo | in_progress | blocked | done" },
      },
    },
  },
  {
    name: "get_habit_consistency",
    description: "Read-only: Fetch rolling 30-day habit consistency rates, compassionate streaks, and struggling habits.",
    parameters: {
      type: "OBJECT",
      properties: {},
    },
  },
  {
    name: "get_goals_progress",
    description: "Read-only: Fetch active short-term and long-term goals, progress %, and upcoming milestones.",
    parameters: {
      type: "OBJECT",
      properties: {},
    },
  },
  {
    name: "get_calendar_window",
    description: "Read-only: Fetch scheduled events, time-blocked tasks, recurring bills, and deadlines in a date window.",
    parameters: {
      type: "OBJECT",
      properties: {
        startDate: { type: "STRING", description: "Start date YYYY-MM-DD" },
        endDate: { type: "STRING", description: "End date YYYY-MM-DD" },
      },
    },
  },
  {
    name: "propose_action",
    description:
      "Propose a pending write action (create_task, create_calendar_event, create_habit, or upsert_budget) that the user must explicitly confirm before execution. Never modifies domain records directly.",
    parameters: {
      type: "OBJECT",
      properties: {
        actionType: {
          type: "STRING",
          description: "One of: create_task | create_calendar_event | create_habit | upsert_budget",
        },
        summary: {
          type: "STRING",
          description: "Concise human-readable description of what will change upon confirmation.",
        },
        payloadJson: {
          type: "STRING",
          description: "JSON string matching the target actionType schema.",
        },
      },
      required: ["actionType", "summary", "payloadJson"],
    },
  },
] as const;
