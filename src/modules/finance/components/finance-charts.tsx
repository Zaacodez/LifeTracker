"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatCurrency } from "@/lib/money";
import type { CategorySpendingPoint, WeeklyCashflowPoint } from "@/modules/finance/service";

export function WeeklyCashflowChart({
  data,
  currency,
  locale,
  height = 220,
}: {
  data: WeeklyCashflowPoint[];
  currency: string;
  locale: string;
  height?: number;
}) {
  return (
    <div style={{ width: "100%", height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: -12, bottom: 0 }} barGap={6}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-default)" />
          <XAxis
            dataKey="label"
            tick={{ fontSize: 12, fill: "var(--text-muted)" }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            tick={{ fontSize: 11, fill: "var(--text-muted)" }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            cursor={{ fill: "var(--bg-subtle)", opacity: 0.6 }}
            contentStyle={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-default)",
              borderRadius: "8px",
              fontSize: "12px",
              color: "var(--text-primary)",
            }}
            formatter={(val) =>
              formatCurrency(Math.round(Number(val ?? 0) * 100), currency, locale)
            }
          />
          <Bar dataKey="income" name="Income" fill="#059669" radius={[4, 4, 0, 0]} maxBarSize={28} />
          <Bar dataKey="expense" name="Expense" fill="#475569" radius={[4, 4, 0, 0]} maxBarSize={28} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function CategorySpendingList({
  items,
  currency,
  locale,
}: {
  items: CategorySpendingPoint[];
  currency: string;
  locale: string;
}) {
  if (items.length === 0) {
    return (
      <p className="py-8 text-center text-xs text-ink-muted">
        No expenses recorded for this month yet.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      {items.slice(0, 6).map((item) => (
        <div key={item.categoryId} className="space-y-1">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-ink">{item.name}</span>
            <span className="font-mono text-ink-secondary tabular-nums">
              {formatCurrency(item.cents, currency, locale)} ({item.pct}%)
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-subtle">
            <div
              className="h-full rounded-full"
              style={{
                width: `${Math.min(100, item.pct)}%`,
                backgroundColor: item.color,
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}
