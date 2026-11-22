import {
  addCents,
  parseMoneyToCents,
  percentageOf,
  subtractCents,
} from "@/lib/money";

export type LedgerTxLike = {
  type: "income" | "expense" | "transfer";
  amount: string;
  occurred_on: string;
  category_id: string | null;
};

export type BudgetLike = {
  id: string;
  category_id: string;
  limit_amount: string;
  alert_threshold_pct: number;
};

export type CategoryLike = {
  id: string;
  name: string;
  color: string;
  type: "income" | "expense";
};

export type MonthlyFinanceSummary = {
  incomeCents: number;
  expenseCents: number;
  netCents: number;
  savingsRatePct: number;
};

/**
 * Computes monthly cashflow totals strictly in integer cents.
 * Transfers are explicitly excluded so internal wallet moves never distort income or spending.
 */
export function computeMonthlyFinanceSummary(
  transactions: readonly LedgerTxLike[],
  monthPrefix: string, // YYYY-MM
): MonthlyFinanceSummary {
  let incomeCents = 0;
  let expenseCents = 0;

  for (const tx of transactions) {
    if (!tx.occurred_on.startsWith(monthPrefix)) continue;
    if (tx.type === "transfer") continue;
    const cents = parseMoneyToCents(tx.amount);
    if (tx.type === "income") {
      incomeCents = addCents(incomeCents, cents);
    } else if (tx.type === "expense") {
      expenseCents = addCents(expenseCents, cents);
    }
  }

  const netCents = subtractCents(incomeCents, expenseCents);
  const savingsRatePct =
    incomeCents > 0 ? Math.max(-100, Math.round((netCents / incomeCents) * 1000) / 10) : 0;

  return { incomeCents, expenseCents, netCents, savingsRatePct };
}

export type BudgetUsageItem = {
  id: string;
  categoryId: string;
  categoryName: string;
  limitCents: number;
  spentCents: number;
  remainingCents: number;
  pctUsed: number;
  status: "normal" | "warning" | "exceeded";
  alertThresholdPct: number;
};

export function computeBudgetUsage(
  budgets: readonly BudgetLike[],
  transactions: readonly LedgerTxLike[],
  categories: readonly CategoryLike[],
  monthPrefix: string,
): BudgetUsageItem[] {
  const catMap = new Map(categories.map((c) => [c.id, c]));
  const spentByCategory = new Map<string, number>();

  for (const tx of transactions) {
    if (tx.type !== "expense" || !tx.category_id || !tx.occurred_on.startsWith(monthPrefix)) {
      continue;
    }
    const prev = spentByCategory.get(tx.category_id) ?? 0;
    spentByCategory.set(tx.category_id, addCents(prev, parseMoneyToCents(tx.amount)));
  }

  return budgets
    .map((b) => {
      const limitCents = parseMoneyToCents(b.limit_amount);
      const spentCents = spentByCategory.get(b.category_id) ?? 0;
      const remainingCents = subtractCents(limitCents, spentCents);
      const pctUsed = percentageOf(spentCents, limitCents);
      const status: BudgetUsageItem["status"] =
        pctUsed >= 100 ? "exceeded" : pctUsed >= b.alert_threshold_pct ? "warning" : "normal";

      return {
        id: b.id,
        categoryId: b.category_id,
        categoryName: catMap.get(b.category_id)?.name ?? "Category",
        limitCents,
        spentCents,
        remainingCents,
        pctUsed,
        status,
        alertThresholdPct: b.alert_threshold_pct,
      };
    })
    .sort((a, b) => b.pctUsed - a.pctUsed);
}

export type WeeklyCashflowPoint = {
  label: string;
  income: number;
  expense: number;
};

export function computeCashflowByWeek(
  transactions: readonly LedgerTxLike[],
  monthPrefix: string,
): WeeklyCashflowPoint[] {
  const buckets = [
    { label: "Week 1", incomeCents: 0, expenseCents: 0 },
    { label: "Week 2", incomeCents: 0, expenseCents: 0 },
    { label: "Week 3", incomeCents: 0, expenseCents: 0 },
    { label: "Week 4", incomeCents: 0, expenseCents: 0 },
  ];

  for (const tx of transactions) {
    if (tx.type === "transfer" || !tx.occurred_on.startsWith(monthPrefix)) continue;
    const day = Number(tx.occurred_on.slice(8, 10));
    const idx = Math.min(3, Math.max(0, Math.floor((day - 1) / 7)));
    const bucket = buckets[idx]!;
    const cents = parseMoneyToCents(tx.amount);
    if (tx.type === "income") bucket.incomeCents = addCents(bucket.incomeCents, cents);
    else bucket.expenseCents = addCents(bucket.expenseCents, cents);
  }

  return buckets.map((b) => ({
    label: b.label,
    income: b.incomeCents / 100,
    expense: b.expenseCents / 100,
  }));
}

export type CategorySpendingPoint = {
  categoryId: string;
  name: string;
  color: string;
  cents: number;
  pct: number;
};

export function computeSpendingByCategory(
  transactions: readonly LedgerTxLike[],
  categories: readonly CategoryLike[],
  monthPrefix: string,
): CategorySpendingPoint[] {
  const catMap = new Map(categories.map((c) => [c.id, c]));
  const totals = new Map<string, number>();
  let grandTotal = 0;

  for (const tx of transactions) {
    if (tx.type !== "expense" || !tx.occurred_on.startsWith(monthPrefix)) continue;
    const key = tx.category_id ?? "uncategorized";
    const cents = parseMoneyToCents(tx.amount);
    totals.set(key, addCents(totals.get(key) ?? 0, cents));
    grandTotal = addCents(grandTotal, cents);
  }

  return [...totals.entries()]
    .map(([key, cents]) => {
      const cat = catMap.get(key);
      return {
        categoryId: key,
        name: cat?.name ?? "Uncategorized",
        color: cat?.color ?? "#64748B",
        cents,
        pct: percentageOf(cents, grandTotal),
      };
    })
    .sort((a, b) => b.cents - a.cents);
}

export function computeNextRecurringDate(
  currentDate: string,
  frequency: "weekly" | "biweekly" | "monthly" | "quarterly" | "yearly",
): string {
  const [y, m, d] = currentDate.split("-").map(Number);
  const year = y!;
  const monthIdx = (m ?? 1) - 1;
  const day = d ?? 1;

  if (frequency === "weekly" || frequency === "biweekly") {
    const step = frequency === "weekly" ? 7 : 14;
    return new Date(Date.UTC(year, monthIdx, day + step)).toISOString().slice(0, 10);
  }

  const monthsToAdd = frequency === "monthly" ? 1 : frequency === "quarterly" ? 3 : 12;
  const totalMonth = monthIdx + monthsToAdd;
  const nextYear = year + Math.floor(totalMonth / 12);
  const nextMonth = ((totalMonth % 12) + 12) % 12;
  const maxDay = new Date(Date.UTC(nextYear, nextMonth + 1, 0)).getUTCDate();
  const clampedDay = Math.min(day, maxDay);

  return new Date(Date.UTC(nextYear, nextMonth, clampedDay)).toISOString().slice(0, 10);
}
