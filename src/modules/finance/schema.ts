import { z } from "zod";
import { MONEY_REGEX, SIGNED_MONEY_REGEX } from "@/lib/money";

const positiveMoneyString = z
  .string()
  .trim()
  .refine((v) => MONEY_REGEX.test(v) && Number(v) > 0, "Enter an amount greater than 0 (max 2 decimals)");

const nonNegativeMoneyString = z
  .string()
  .trim()
  .refine((v) => MONEY_REGEX.test(v), "Enter a valid non-negative amount (max 2 decimals)");

const signedMoneyString = z
  .string()
  .trim()
  .refine((v) => SIGNED_MONEY_REGEX.test(v), "Enter a valid balance (max 2 decimals)");

export const createAccountSchema = z.object({
  name: z.string().trim().min(1, "Account name required").max(80),
  accountType: z.enum(["checking", "savings", "cash", "credit_card", "investment", "other"]),
  initialBalance: signedMoneyString.default("0.00"),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#2563EB"),
});

export const createCategorySchema = z.object({
  name: z.string().trim().min(1, "Category name required").max(60),
  type: z.enum(["income", "expense"]),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#475569"),
});

export const recordTransactionSchema = z.object({
  accountId: z.string().uuid("Select a wallet"),
  type: z.enum(["income", "expense"]),
  amount: positiveMoneyString,
  occurredOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD"),
  categoryId: z.string().uuid().nullable().optional(),
  merchant: z.string().trim().max(120).default(""),
  notes: z.string().max(1000).default(""),
  savingsGoalId: z.string().uuid().nullable().optional(),
  debtId: z.string().uuid().nullable().optional(),
  idempotencyKey: z.string().max(120).optional(),
});

export const transferSchema = z
  .object({
    fromAccountId: z.string().uuid("Select source wallet"),
    toAccountId: z.string().uuid("Select destination wallet"),
    amount: positiveMoneyString,
    occurredOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    notes: z.string().max(500).default(""),
  })
  .refine((d) => d.fromAccountId !== d.toAccountId, {
    path: ["toAccountId"],
    message: "Source and destination wallets must be different",
  });

export const upsertBudgetSchema = z.object({
  categoryId: z.string().uuid("Select an expense category"),
  monthDate: z.string().regex(/^\d{4}-\d{2}-01$/, "Budget month must be YYYY-MM-01"),
  limitAmount: positiveMoneyString,
  alertThresholdPct: z.number().int().min(1).max(100).default(80),
});

export const createRecurringTxSchema = z.object({
  accountId: z.string().uuid("Select a wallet"),
  categoryId: z.string().uuid().nullable().optional(),
  type: z.enum(["income", "expense"]),
  amount: positiveMoneyString,
  merchantOrTitle: z.string().trim().min(1, "Title is required").max(120),
  frequency: z.enum(["weekly", "biweekly", "monthly", "quarterly", "yearly"]),
  nextRunDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  autoPost: z.boolean().default(false),
});

export const createSavingsGoalSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(120),
  targetAmount: positiveMoneyString,
  currentAmount: nonNegativeMoneyString.default("0.00"),
  accountId: z.string().uuid().nullable().optional(),
  goalId: z.string().uuid().nullable().optional(),
  targetDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
});

export const createDebtSchema = z.object({
  name: z.string().trim().min(1, "Debt name is required").max(120),
  lender: z.string().trim().max(100).default(""),
  principalAmount: positiveMoneyString,
  remainingAmount: nonNegativeMoneyString,
  interestRateApr: nonNegativeMoneyString.default("0.00"),
  minimumPayment: nonNegativeMoneyString.default("0.00"),
  dueDayOfMonth: z.number().int().min(1).max(31).nullable().optional(),
});

export type CreateAccountInput = z.infer<typeof createAccountSchema>;
export type RecordTransactionInput = z.infer<typeof recordTransactionSchema>;
export type TransferInput = z.infer<typeof transferSchema>;
export type UpsertBudgetInput = z.infer<typeof upsertBudgetSchema>;
export type CreateRecurringTxInput = z.infer<typeof createRecurringTxSchema>;
export type CreateSavingsGoalInput = z.infer<typeof createSavingsGoalSchema>;
export type CreateDebtInput = z.infer<typeof createDebtSchema>;
