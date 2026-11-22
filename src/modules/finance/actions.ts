"use server";

import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { fail, mapZodError, ok, type ActionResult } from "@/lib/errors";
import { centsToDecimalString, parseMoneyToCents, parseSignedMoneyToCents } from "@/lib/money";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  createAccountSchema,
  createCategorySchema,
  createDebtSchema,
  createRecurringTxSchema,
  createSavingsGoalSchema,
  recordTransactionSchema,
  transferSchema,
  upsertBudgetSchema,
  type CreateAccountInput,
  type CreateDebtInput,
  type CreateRecurringTxInput,
  type CreateSavingsGoalInput,
  type RecordTransactionInput,
  type TransferInput,
  type UpsertBudgetInput,
} from "./schema";
import { computeNextRecurringDate } from "./service";

async function getAuth() {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { ok: false as const, error: fail("INTERNAL_ERROR", "Supabase is not configured.") };
  }
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { ok: false as const, error: fail("UNAUTHORIZED", "Authentication required.") };
  }
  return { ok: true as const, supabase, user };
}

function revalidateFinanceRoutes() {
  revalidatePath("/finance");
  revalidatePath("/dashboard");
  revalidatePath("/goals");
  revalidatePath("/calendar");
  revalidatePath("/reports");
}

export async function createFinanceAccount(
  input: CreateAccountInput,
): Promise<ActionResult<{ id: string }>> {
  const parsed = createAccountSchema.safeParse(input);
  if (!parsed.success) return mapZodError(parsed.error, "Invalid account details");

  const auth = await getAuth();
  if (!auth.ok) return auth.error;
  const { supabase, user } = auth;

  const balanceDecimal = centsToDecimalString(parseSignedMoneyToCents(parsed.data.initialBalance));
  const { data, error } = await supabase
    .from("finance_accounts")
    .insert({
      user_id: user.id,
      name: parsed.data.name,
      account_type: parsed.data.accountType,
      initial_balance: balanceDecimal,
      current_balance: balanceDecimal,
      color: parsed.data.color,
    })
    .select("id")
    .single();

  if (error || !data) return fail("INTERNAL_ERROR", error?.message ?? "Could not create wallet.");

  revalidateFinanceRoutes();
  return ok({ id: data.id });
}

export async function archiveFinanceAccount(
  accountId: string,
): Promise<ActionResult<{ archived: boolean }>> {
  const auth = await getAuth();
  if (!auth.ok) return auth.error;
  const { supabase, user } = auth;

  const { error } = await supabase
    .from("finance_accounts")
    .update({ is_archived: true })
    .eq("id", accountId)
    .eq("user_id", user.id);

  if (error) return fail("INTERNAL_ERROR", error.message);

  revalidateFinanceRoutes();
  return ok({ archived: true });
}

export async function createFinanceCategory(input: {
  name: string;
  type: "income" | "expense";
  color?: string;
}): Promise<ActionResult<{ id: string }>> {
  const parsed = createCategorySchema.safeParse(input);
  if (!parsed.success) return mapZodError(parsed.error);

  const auth = await getAuth();
  if (!auth.ok) return auth.error;
  const { supabase, user } = auth;

  const { data, error } = await supabase
    .from("finance_categories")
    .insert({
      user_id: user.id,
      name: parsed.data.name,
      type: parsed.data.type,
      color: parsed.data.color,
    })
    .select("id")
    .single();

  if (error || !data) return fail("CONFLICT", "Category already exists or invalid.");

  revalidateFinanceRoutes();
  return ok({ id: data.id });
}

export async function recordTransactionAction(
  input: RecordTransactionInput,
): Promise<ActionResult<{ id: string }>> {
  const parsed = recordTransactionSchema.safeParse(input);
  if (!parsed.success) return mapZodError(parsed.error, "Invalid transaction");

  const auth = await getAuth();
  if (!auth.ok) return auth.error;
  const { supabase } = auth;

  const amountDecimal = centsToDecimalString(parseMoneyToCents(parsed.data.amount));
  const idempotencyKey = parsed.data.idempotencyKey ?? crypto.randomUUID();

  const { data, error } = await supabase.rpc("record_transaction", {
    p_account_id: parsed.data.accountId,
    p_type: parsed.data.type,
    p_amount: amountDecimal,
    p_occurred_on: parsed.data.occurredOn,
    p_category_id: parsed.data.categoryId ?? null,
    p_merchant: parsed.data.merchant,
    p_notes: parsed.data.notes,
    p_savings_goal_id: parsed.data.savingsGoalId ?? null,
    p_debt_id: parsed.data.debtId ?? null,
    p_idempotency_key: idempotencyKey,
  });

  if (error || !data) {
    return fail("INTERNAL_ERROR", error?.message ?? "Could not record transaction.");
  }

  revalidateFinanceRoutes();
  revalidatePath("/", "layout");
  return ok({ id: data.id });
}

export async function createTransferAction(
  input: TransferInput,
): Promise<ActionResult<{ outId: string; inId: string }>> {
  const parsed = transferSchema.safeParse(input);
  if (!parsed.success) return mapZodError(parsed.error, "Invalid transfer");

  const auth = await getAuth();
  if (!auth.ok) return auth.error;
  const { supabase } = auth;

  const amountDecimal = centsToDecimalString(parseMoneyToCents(parsed.data.amount));
  const { data, error } = await supabase.rpc("create_account_transfer", {
    p_from_account_id: parsed.data.fromAccountId,
    p_to_account_id: parsed.data.toAccountId,
    p_amount: amountDecimal,
    p_occurred_on: parsed.data.occurredOn,
    p_notes: parsed.data.notes,
    p_idempotency_key: crypto.randomUUID(),
  });

  const row = data?.[0];
  if (error || !row) {
    return fail("INTERNAL_ERROR", error?.message ?? "Transfer failed.");
  }

  revalidateFinanceRoutes();
  return ok({ outId: row.out_transaction_id, inId: row.in_transaction_id });
}

export async function deleteTransactionAction(
  transactionId: string,
): Promise<ActionResult<{ deleted: boolean }>> {
  const auth = await getAuth();
  if (!auth.ok) return auth.error;
  const { supabase } = auth;

  const { error } = await supabase.rpc("delete_transaction_atomic", {
    p_transaction_id: transactionId,
  });

  if (error) return fail("INTERNAL_ERROR", error.message);

  revalidateFinanceRoutes();
  return ok({ deleted: true });
}

export async function upsertBudgetAction(
  input: UpsertBudgetInput,
): Promise<ActionResult<{ id: string }>> {
  const parsed = upsertBudgetSchema.safeParse(input);
  if (!parsed.success) return mapZodError(parsed.error, "Invalid budget");

  const auth = await getAuth();
  if (!auth.ok) return auth.error;
  const { supabase, user } = auth;

  const limitDecimal = centsToDecimalString(parseMoneyToCents(parsed.data.limitAmount));

  const { data, error } = await supabase
    .from("budgets")
    .upsert(
      {
        user_id: user.id,
        category_id: parsed.data.categoryId,
        month_date: parsed.data.monthDate,
        limit_amount: limitDecimal,
        alert_threshold_pct: parsed.data.alertThresholdPct,
      },
      { onConflict: "user_id,category_id,month_date" },
    )
    .select("id")
    .single();

  if (error || !data) return fail("INTERNAL_ERROR", error?.message ?? "Could not save budget.");

  revalidateFinanceRoutes();
  return ok({ id: data.id });
}

export async function deleteBudgetAction(budgetId: string): Promise<ActionResult<{ deleted: boolean }>> {
  const auth = await getAuth();
  if (!auth.ok) return auth.error;
  const { supabase, user } = auth;

  const { error } = await supabase
    .from("budgets")
    .delete()
    .eq("id", budgetId)
    .eq("user_id", user.id);

  if (error) return fail("INTERNAL_ERROR", error.message);

  revalidateFinanceRoutes();
  return ok({ deleted: true });
}

export async function createRecurringTransactionAction(
  input: CreateRecurringTxInput,
): Promise<ActionResult<{ id: string }>> {
  const parsed = createRecurringTxSchema.safeParse(input);
  if (!parsed.success) return mapZodError(parsed.error);

  const auth = await getAuth();
  if (!auth.ok) return auth.error;
  const { supabase, user } = auth;

  const { data, error } = await supabase
    .from("recurring_transactions")
    .insert({
      user_id: user.id,
      account_id: parsed.data.accountId,
      category_id: parsed.data.categoryId ?? null,
      type: parsed.data.type,
      amount: centsToDecimalString(parseMoneyToCents(parsed.data.amount)),
      merchant_or_title: parsed.data.merchantOrTitle,
      frequency: parsed.data.frequency,
      next_run_date: parsed.data.nextRunDate,
      auto_post: parsed.data.autoPost,
    })
    .select("id")
    .single();

  if (error || !data) return fail("INTERNAL_ERROR", error?.message ?? "Could not create template.");

  revalidateFinanceRoutes();
  return ok({ id: data.id });
}

export async function postRecurringTransactionNow(
  recurringId: string,
): Promise<ActionResult<{ transactionId: string; nextRunDate: string }>> {
  const auth = await getAuth();
  if (!auth.ok) return auth.error;
  const { supabase, user } = auth;

  const { data: rec } = await supabase
    .from("recurring_transactions")
    .select("*")
    .eq("id", recurringId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!rec) return fail("NOT_FOUND", "Recurring template not found.");

  const idempotencyKey = `rec:${rec.id}:${rec.next_run_date}`;
  const { data: tx, error } = await supabase.rpc("record_transaction", {
    p_account_id: rec.account_id,
    p_type: rec.type,
    p_amount: rec.amount,
    p_occurred_on: rec.next_run_date,
    p_category_id: rec.category_id,
    p_merchant: rec.merchant_or_title,
    p_notes: `Recurring (${rec.frequency})`,
    p_recurring_id: rec.id,
    p_idempotency_key: idempotencyKey,
  });

  if (error || !tx) return fail("INTERNAL_ERROR", error?.message ?? "Could not post transaction.");

  const nextRunDate = computeNextRecurringDate(rec.next_run_date, rec.frequency);
  await supabase
    .from("recurring_transactions")
    .update({ next_run_date: nextRunDate })
    .eq("id", rec.id)
    .eq("user_id", user.id);

  revalidateFinanceRoutes();
  return ok({ transactionId: tx.id, nextRunDate });
}

export async function toggleRecurringTransactionAction(
  recurringId: string,
  isActive: boolean,
): Promise<ActionResult<{ updated: boolean }>> {
  const auth = await getAuth();
  if (!auth.ok) return auth.error;
  const { supabase, user } = auth;

  const { error } = await supabase
    .from("recurring_transactions")
    .update({ is_active: isActive })
    .eq("id", recurringId)
    .eq("user_id", user.id);

  if (error) return fail("INTERNAL_ERROR", error.message);

  revalidateFinanceRoutes();
  return ok({ updated: true });
}

export async function createSavingsGoalAction(
  input: CreateSavingsGoalInput,
): Promise<ActionResult<{ id: string }>> {
  const parsed = createSavingsGoalSchema.safeParse(input);
  if (!parsed.success) return mapZodError(parsed.error);

  const auth = await getAuth();
  if (!auth.ok) return auth.error;
  const { supabase, user } = auth;

  const { data, error } = await supabase
    .from("savings_goals")
    .insert({
      user_id: user.id,
      name: parsed.data.name,
      target_amount: centsToDecimalString(parseMoneyToCents(parsed.data.targetAmount)),
      current_amount: centsToDecimalString(parseMoneyToCents(parsed.data.currentAmount)),
      account_id: parsed.data.accountId ?? null,
      goal_id: parsed.data.goalId ?? null,
      target_date: parsed.data.targetDate ?? null,
    })
    .select("id")
    .single();

  if (error || !data) return fail("INTERNAL_ERROR", error?.message ?? "Could not create savings goal.");

  revalidateFinanceRoutes();
  return ok({ id: data.id });
}

export async function createDebtAction(
  input: CreateDebtInput,
): Promise<ActionResult<{ id: string }>> {
  const parsed = createDebtSchema.safeParse(input);
  if (!parsed.success) return mapZodError(parsed.error);

  const auth = await getAuth();
  if (!auth.ok) return auth.error;
  const { supabase, user } = auth;

  const { data, error } = await supabase
    .from("debts")
    .insert({
      user_id: user.id,
      name: parsed.data.name,
      lender: parsed.data.lender,
      principal_amount: centsToDecimalString(parseMoneyToCents(parsed.data.principalAmount)),
      remaining_amount: centsToDecimalString(parseMoneyToCents(parsed.data.remainingAmount)),
      interest_rate_apr: centsToDecimalString(parseMoneyToCents(parsed.data.interestRateApr)),
      minimum_payment: centsToDecimalString(parseMoneyToCents(parsed.data.minimumPayment)),
      due_day_of_month: parsed.data.dueDayOfMonth ?? null,
    })
    .select("id")
    .single();

  if (error || !data) return fail("INTERNAL_ERROR", error?.message ?? "Could not create debt.");

  revalidateFinanceRoutes();
  return ok({ id: data.id });
}
