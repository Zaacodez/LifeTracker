"use client";

import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { CheckSquare, Download, Repeat, Target, Wallet } from "lucide-react";
import { StatCard } from "@/components/shared/stat-card";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency } from "@/lib/money";
import { CategorySpendingList } from "@/modules/finance/components/finance-charts";
import type { ReportsData } from "@/modules/reports/queries";

export function ReportsWorkspace({
  data,
  currency,
  locale,
}: {
  data: ReportsData;
  currency: string;
  locale: string;
}) {
  const expenseDeltaCents =
    data.currentFinance.expenseCents - data.previousFinance.expenseCents;
  const deltaLabel =
    data.previousFinance.expenseCents === 0
      ? `Prior month (${data.previousMonth}): no spend`
      : `${expenseDeltaCents >= 0 ? "+" : "-"}${formatCurrency(Math.abs(expenseDeltaCents), currency, locale)} vs ${data.previousMonth}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-ink">Reports & Analytics</h2>
          <p className="text-sm text-ink-secondary">
            Cross-module productivity, financial trends, habit consistency, and sanitized data
            exports.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" asChild>
            <a href="/api/reports/export?scope=transactions&format=csv">
              <Download className="h-3.5 w-3.5" />
              <span>Transactions CSV</span>
            </a>
          </Button>
          <Button variant="secondary" size="sm" asChild>
            <a href="/api/reports/export?scope=tasks&format=csv">
              <Download className="h-3.5 w-3.5" />
              <span>Tasks CSV</span>
            </a>
          </Button>
          <Button size="sm" asChild>
            <a href="/api/reports/export?scope=all&format=json">
              <Download className="h-3.5 w-3.5" />
              <span>Full Archive JSON</span>
            </a>
          </Button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Monthly Net Cashflow"
          value={formatCurrency(data.currentFinance.netCents, currency, locale)}
          sublabel={`Savings rate ${data.currentFinance.savingsRatePct}% · ${deltaLabel}`}
          tone={data.currentFinance.netCents >= 0 ? "positive" : "warning"}
          icon={Wallet}
        />
        <StatCard
          label="Tasks Completed"
          value={String(data.tasksCompletedThisMonth)}
          sublabel={`${data.focusHoursThisMonth}h focus logged in ${data.currentMonth}`}
          icon={CheckSquare}
        />
        <StatCard
          label="Habit Consistency"
          value={`${data.habitConsistency30d}%`}
          sublabel="Rolling 30-day average"
          tone={data.habitConsistency30d >= 75 ? "positive" : "neutral"}
          icon={Repeat}
        />
        <StatCard
          label="Goal Velocity"
          value={`${data.avgActiveGoalProgress}%`}
          sublabel={`${data.goalsCompletedCount} completed · ${data.goalsActiveCount} active`}
          icon={Target}
        />
      </div>

      {/* Charts */}
      <div className="grid gap-5 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>6-Month Cashflow Trend</CardTitle>
            <CardDescription>
              Historical comparison of monthly income, expenses, and net cashflow.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div style={{ width: "100%", height: 260 }}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data.sixMonthTrend} margin={{ top: 8, right: 12, left: -8, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-default)" />
                  <XAxis
                    dataKey="month"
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
                    contentStyle={{
                      backgroundColor: "var(--bg-surface)",
                      borderColor: "var(--border-default)",
                      borderRadius: "8px",
                      fontSize: "12px",
                    }}
                    formatter={(val) =>
                      formatCurrency(Math.round(Number(val ?? 0) * 100), currency, locale)
                    }
                  />
                  <Line
                    type="monotone"
                    dataKey="income"
                    name="Income"
                    stroke="#059669"
                    strokeWidth={2}
                    dot={{ r: 3 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="expense"
                    name="Spending"
                    stroke="#475569"
                    strokeWidth={2}
                    dot={{ r: 3 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="net"
                    name="Net"
                    stroke="#2563EB"
                    strokeWidth={2}
                    strokeDasharray="4 4"
                    dot={{ r: 3 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Spending Mix ({data.currentMonth})</CardTitle>
            <CardDescription>Share of monthly expenses by category.</CardDescription>
          </CardHeader>
          <CardContent>
            <CategorySpendingList
              items={data.categoryBreakdown}
              currency={currency}
              locale={locale}
            />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
