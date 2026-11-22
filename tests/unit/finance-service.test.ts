import { describe, expect, it } from "vitest";
import {
  computeBudgetUsage,
  computeCashflowByWeek,
  computeMonthlyFinanceSummary,
  computeNextRecurringDate,
} from "@/modules/finance/service";

describe("finance domain calculations", () => {
  const sampleTxs = [
    { type: "income" as const, amount: "5000.00", occurred_on: "2026-11-01", category_id: "sal" },
    { type: "expense" as const, amount: "412.00", occurred_on: "2026-11-05", category_id: "din" },
    { type: "expense" as const, amount: "650.25", occurred_on: "2026-11-12", category_id: "groc" },
    // Transfers must NOT inflate income or spending
    { type: "transfer" as const, amount: "1000.00", occurred_on: "2026-11-15", category_id: null },
    { type: "transfer" as const, amount: "1000.00", occurred_on: "2026-11-15", category_id: null },
    // Previous month should be ignored for 2026-11
    { type: "expense" as const, amount: "999.99", occurred_on: "2026-10-20", category_id: "din" },
  ];

  it("excludes internal transfers and other months from monthly totals", () => {
    const summary = computeMonthlyFinanceSummary(sampleTxs, "2026-11");
    expect(summary.incomeCents).toBe(500000);
    expect(summary.expenseCents).toBe(106225);
    expect(summary.netCents).toBe(393775);
    expect(summary.savingsRatePct).toBe(78.8);
  });

  it("derives normal, warning, and exceeded budget statuses accurately", () => {
    const usage = computeBudgetUsage(
      [
        { id: "b1", category_id: "din", limit_amount: "450.00", alert_threshold_pct: 80 },
        { id: "b2", category_id: "groc", limit_amount: "600.00", alert_threshold_pct: 80 },
      ],
      sampleTxs,
      [
        { id: "din", name: "Dining", color: "#D97706", type: "expense" },
        { id: "groc", name: "Groceries", color: "#2563EB", type: "expense" },
      ],
      "2026-11",
    );

    const groc = usage.find((u) => u.categoryId === "groc")!;
    const din = usage.find((u) => u.categoryId === "din")!;
    expect(groc.status).toBe("exceeded");
    expect(din.status).toBe("warning");
    expect(din.pctUsed).toBe(91.6);
  });

  it("aggregates weekly cashflow excluding transfers and advances recurring dates cleanly", () => {
    const weeks = computeCashflowByWeek(sampleTxs, "2026-11");
    expect(weeks[0]?.income).toBe(5000);
    expect(weeks[0]?.expense).toBe(412);
    expect(weeks[1]?.expense).toBe(650.25);
    expect(weeks[2]?.expense).toBe(0); // transfer excluded

    expect(computeNextRecurringDate("2026-01-31", "monthly")).toBe("2026-02-28");
    expect(computeNextRecurringDate("2026-11-01", "weekly")).toBe("2026-11-08");
  });
});
