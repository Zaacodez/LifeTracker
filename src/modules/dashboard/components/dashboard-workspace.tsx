"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  CalendarDays,
  Check,
  CheckCircle2,
  CheckSquare,
  Circle,
  Loader2,
  Plus,
  RefreshCw,
  Repeat,
  SlidersHorizontal,
  Sparkles,
  Target,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { StatCard } from "@/components/shared/stat-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { Switch } from "@/components/ui/switch";
import { formatCurrency } from "@/lib/money";
import { cn } from "@/lib/utils";
import { refreshDailyBrief, updateDashboardLayout } from "@/modules/dashboard/actions";
import type { DashboardData, DashboardWidgetLayout } from "@/modules/dashboard/queries";
import { WeeklyCashflowChart } from "@/modules/finance/components/finance-charts";
import { clearHabitCheckIn, logHabitCheckIn } from "@/modules/habits/actions";
import { updateTask } from "@/modules/tasks/actions";

const WIDGET_LABELS: Record<DashboardWidgetLayout["widget_key"], string> = {
  kpi_summary: "KPI Summary Strip",
  ai_daily_brief: "AI Daily Brief",
  today_tasks: "Priority Tasks",
  today_habits: "Today's Habits",
  upcoming_schedule: "Upcoming Schedule (48h)",
  finance_pulse: "Monthly Cashflow & Budget Alerts",
  goal_progress: "Active Goal Progress",
};

const DEFAULT_WIDGET_ORDER: DashboardWidgetLayout["widget_key"][] = [
  "kpi_summary",
  "ai_daily_brief",
  "today_tasks",
  "today_habits",
  "upcoming_schedule",
  "finance_pulse",
  "goal_progress",
];

export function DashboardWorkspace({
  greeting,
  displayName,
  dateLabel,
  currency,
  locale,
  data,
}: {
  greeting: string;
  displayName: string;
  dateLabel: string;
  currency: string;
  locale: string;
  data: DashboardData;
}) {
  const router = useRouter();
  const [isPending, startTransition] = React.useTransition();
  const [customizeOpen, setCustomizeOpen] = React.useState(false);

  const normalizedWidgets = React.useMemo(() => {
    const map = new Map(data.layouts.map((l) => [l.widget_key, l]));
    return DEFAULT_WIDGET_ORDER.map((key, idx) => ({
      widgetKey: key,
      position: map.get(key)?.position ?? idx,
      isVisible: map.get(key)?.is_visible ?? true,
    })).sort((a, b) => a.position - b.position);
  }, [data.layouts]);

  const [draftWidgets, setDraftWidgets] = React.useState(normalizedWidgets);

  React.useEffect(() => {
    setDraftWidgets(normalizedWidgets);
  }, [normalizedWidgets]);

  const isVisible = (key: DashboardWidgetLayout["widget_key"]) =>
    normalizedWidgets.find((w) => w.widgetKey === key)?.isVisible ?? true;

  function moveWidget(idx: number, dir: -1 | 1) {
    setDraftWidgets((prev) => {
      const next = [...prev];
      const swapIdx = idx + dir;
      if (swapIdx < 0 || swapIdx >= next.length) return prev;
      const tmp = next[idx]!;
      next[idx] = next[swapIdx]!;
      next[swapIdx] = tmp;
      return next.map((item, i) => ({ ...item, position: i }));
    });
  }

  function handleSaveLayout() {
    startTransition(async () => {
      const res = await updateDashboardLayout(draftWidgets);
      if (!res.ok) toast.error(res.error.message);
      else {
        setCustomizeOpen(false);
        toast.success("Dashboard layout saved");
        router.refresh();
      }
    });
  }

  const openPriorityTasks = data.tasks.filter((t) => t.status !== "done").slice(0, 5);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-ink">
            {greeting}, {displayName}
          </h2>
          <p className="mt-0.5 text-sm text-ink-secondary">{dateLabel} · Daily Overview</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => setCustomizeOpen(true)}>
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>Customize</span>
          </Button>
          <Button size="sm" asChild>
            <Link href="/tasks?new=1">
              <Plus className="h-3.5 w-3.5" />
              <span>Quick Task</span>
            </Link>
          </Button>
        </div>
      </div>

      {/* 1. KPI Summary Strip */}
      {isVisible("kpi_summary") && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label="Tasks Progress"
            value={`${data.doneTasksCount} / ${data.tasks.length}`}
            sublabel={`${data.openTasksCount} open task${data.openTasksCount === 1 ? "" : "s"}`}
            tone={data.openTasksCount === 0 && data.tasks.length > 0 ? "positive" : "neutral"}
            icon={CheckSquare}
          />
          <StatCard
            label="Monthly Balance"
            value={formatCurrency(data.financeSummary.netCents, currency, locale)}
            sublabel={`Net wallets ${formatCurrency(data.totalWalletCents, currency, locale)}`}
            tone={data.financeSummary.netCents >= 0 ? "positive" : "warning"}
            icon={Wallet}
          />
          <StatCard
            label="Habit Consistency"
            value={`${data.averageConsistency30d}%`}
            sublabel={`30-day rolling across ${data.habits.length} habit${data.habits.length === 1 ? "" : "s"}`}
            tone={data.averageConsistency30d >= 75 ? "positive" : "neutral"}
            icon={Repeat}
          />
          <StatCard
            label="Active Goals"
            value={`${data.averageGoalProgress}%`}
            sublabel={`${data.goals.length} active life goal${data.goals.length === 1 ? "" : "s"}`}
            icon={Target}
          />
        </div>
      )}

      {/* Main 2-Column Workspace */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left Main Column */}
        <div className="space-y-5 lg:col-span-7">
          {isVisible("today_tasks") && (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0">
                <CardTitle>Priority Tasks</CardTitle>
                <Link href="/tasks" className="text-xs font-medium text-brand hover:underline">
                  View all
                </Link>
              </CardHeader>
              <CardContent>
                {openPriorityTasks.length === 0 ? (
                  <p className="py-6 text-center text-xs text-ink-muted">
                    All caught up! Add tasks from the Tasks workspace.
                  </p>
                ) : (
                  <ul className="divide-y divide-border-hairline">
                    {openPriorityTasks.map((task) => (
                      <li key={task.id} className="flex items-center justify-between gap-3 py-2.5">
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => {
                            startTransition(async () => {
                              await updateTask({ id: task.id, status: "done" });
                              toast.success("Task completed");
                              router.refresh();
                            });
                          }}
                          className="flex min-w-0 items-center gap-2.5 text-left cursor-pointer group"
                        >
                          <Circle className="h-4 w-4 shrink-0 text-ink-muted group-hover:text-positive" />
                          <span className="truncate text-sm font-medium text-ink">
                            {task.title}
                          </span>
                        </button>
                        <div className="flex items-center gap-2 shrink-0">
                          {task.due_at && (
                            <span className="font-mono text-[11px] text-ink-muted tabular-nums">
                              {task.due_at.slice(5, 10)}
                            </span>
                          )}
                          <Badge variant="outline" className="capitalize text-[11px]">
                            {task.priority}
                          </Badge>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          )}

          {isVisible("finance_pulse") && (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0">
                <div>
                  <CardTitle>Monthly Cashflow ({data.monthDate.slice(0, 7)})</CardTitle>
                </div>
                <Link href="/finance" className="text-xs font-medium text-brand hover:underline">
                  Open Finance
                </Link>
              </CardHeader>
              <CardContent className="space-y-4">
                <WeeklyCashflowChart
                  data={data.weeklyCashflow}
                  currency={currency}
                  locale={locale}
                  height={200}
                />
                {data.budgetAlerts.length > 0 && (
                  <div className="space-y-2 border-t border-border-hairline pt-3">
                    <p className="text-xs font-semibold text-ink-secondary">Budget Watchlist</p>
                    {data.budgetAlerts.map((b) => (
                      <div key={b.id} className="flex items-center justify-between text-xs">
                        <span className="font-medium text-ink">{b.categoryName}</span>
                        <Badge variant={b.status === "exceeded" ? "danger" : "warning"}>
                          {b.pctUsed}% used
                        </Badge>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {isVisible("goal_progress") && (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0">
                <CardTitle>Active Goals</CardTitle>
                <Link href="/goals" className="text-xs font-medium text-brand hover:underline">
                  Manage Goals
                </Link>
              </CardHeader>
              <CardContent className="space-y-3.5">
                {data.goals.length === 0 ? (
                  <p className="py-4 text-center text-xs text-ink-muted">No active goals yet.</p>
                ) : (
                  data.goals.slice(0, 4).map((g) => (
                    <div key={g.id} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-ink">{g.title}</span>
                        <span className="font-mono font-semibold text-ink-secondary tabular-nums">
                          {g.computedProgress}%
                        </span>
                      </div>
                      <Progress value={g.computedProgress} />
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          )}
        </div>

        {/* Right Companion Column */}
        <div className="space-y-5 lg:col-span-5">
          {isVisible("ai_daily_brief") && (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0">
                <CardTitle className="flex items-center gap-1.5">
                  <Sparkles className="h-4 w-4 text-brand" />
                  <span>AI Daily Brief</span>
                </CardTitle>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={isPending}
                  onClick={() => {
                    startTransition(async () => {
                      const res = await refreshDailyBrief();
                      if (!res.ok) toast.error(res.error.message);
                      else {
                        toast.success("Daily brief updated");
                        router.refresh();
                      }
                    });
                  }}
                  className="h-7 px-2 text-xs"
                >
                  {isPending ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <RefreshCw className="h-3.5 w-3.5" />
                  )}
                  <span>Refresh</span>
                </Button>
              </CardHeader>
              <CardContent className="space-y-3">
                {data.dailyInsight ? (
                  <>
                    <div className="rounded-md border border-border-hairline bg-canvas p-3 text-xs leading-relaxed text-ink-secondary">
                      <Badge variant="default" className="mb-1.5 text-[10px]">
                        Factual Summary
                      </Badge>
                      <p>{data.dailyInsight.narrative}</p>
                    </div>
                    {data.dailyInsight.suggestions.length > 0 && (
                      <div className="rounded-md border border-border-hairline p-3 text-xs space-y-1.5">
                        <Badge variant="brand" className="text-[10px]">
                          Suggestions
                        </Badge>
                        <ul className="list-disc pl-4 space-y-1 text-ink-secondary">
                          {data.dailyInsight.suggestions.map((s, idx) => (
                            <li key={idx}>{s}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </>
                ) : (
                  <p className="text-xs text-ink-secondary">
                    Generate a cached daily brief combining your verified tasks, habits, and monthly
                    cashflow.
                  </p>
                )}
              </CardContent>
            </Card>
          )}

          {isVisible("today_habits") && (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0">
                <CardTitle>Today&apos;s Habits</CardTitle>
                <Link href="/habits" className="text-xs font-medium text-brand hover:underline">
                  All Habits
                </Link>
              </CardHeader>
              <CardContent>
                {data.habits.length === 0 ? (
                  <p className="py-4 text-center text-xs text-ink-muted">No active habits yet.</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {data.habits.map((h) => {
                      const done = h.metrics.todayStatus === "completed";
                      return (
                        <button
                          key={h.id}
                          type="button"
                          disabled={isPending}
                          onClick={() => {
                            startTransition(async () => {
                              if (done) {
                                await clearHabitCheckIn(h.id, data.todayDate);
                              } else {
                                await logHabitCheckIn({
                                  habitId: h.id,
                                  logDate: data.todayDate,
                                  status: "completed",
                                  note: "",
                                });
                              }
                              router.refresh();
                            });
                          }}
                          className={cn(
                            "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                            done
                              ? "border-emerald-300 bg-emerald-50 text-positive dark:border-emerald-800 dark:bg-emerald-950/40"
                              : "border-border-hairline bg-surface text-ink hover:bg-subtle",
                          )}
                        >
                          {done ? (
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          ) : (
                            <Check className="h-3.5 w-3.5 text-ink-muted" />
                          )}
                          <span>{h.name}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {isVisible("upcoming_schedule") && (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0">
                <CardTitle className="flex items-center gap-1.5">
                  <CalendarDays className="h-4 w-4 text-ink-secondary" />
                  <span>Upcoming Schedule</span>
                </CardTitle>
                <Link href="/calendar" className="text-xs font-medium text-brand hover:underline">
                  Calendar
                </Link>
              </CardHeader>
              <CardContent>
                {data.upcomingSchedule.length === 0 ? (
                  <p className="py-4 text-center text-xs text-ink-muted">
                    No events or deadlines in the next 48 hours.
                  </p>
                ) : (
                  <ul className="divide-y divide-border-hairline">
                    {data.upcomingSchedule.map((item) => (
                      <li key={item.id} className="flex items-center justify-between py-2 text-xs">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="h-2 w-2 shrink-0 rounded-full"
                            style={{ backgroundColor: item.color }}
                          />
                          <span className="truncate font-medium text-ink">{item.title}</span>
                        </div>
                        <span className="ml-2 shrink-0 font-mono text-ink-muted tabular-nums">
                          {item.isAllDay ? item.localDate.slice(5) : item.startsAt.slice(11, 16)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {/* Customize Widgets Modal */}
      <Dialog open={customizeOpen} onOpenChange={setCustomizeOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Customize Dashboard</DialogTitle>
            <DialogDescription>
              Toggle widget visibility and reorder your daily workspace.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            {draftWidgets.map((w, idx) => (
              <div
                key={w.widgetKey}
                className="flex items-center justify-between rounded-md border border-border-hairline px-3 py-2 text-sm"
              >
                <span className="font-medium text-ink">{WIDGET_LABELS[w.widgetKey]}</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label="Move up"
                    onClick={() => moveWidget(idx, -1)}
                    className="rounded p-1 text-ink-muted hover:bg-subtle cursor-pointer"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Move down"
                    onClick={() => moveWidget(idx, 1)}
                    className="rounded p-1 text-ink-muted hover:bg-subtle cursor-pointer"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <Switch
                    checked={w.isVisible}
                    aria-label={`Toggle ${WIDGET_LABELS[w.widgetKey]}`}
                    onCheckedChange={(checked) =>
                      setDraftWidgets((prev) =>
                        prev.map((item) =>
                          item.widgetKey === w.widgetKey ? { ...item, isVisible: checked } : item,
                        ),
                      )
                    }
                  />
                </div>
              </div>
            ))}
          </div>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setCustomizeOpen(false)}>
              Cancel
            </Button>
            <Button disabled={isPending} onClick={handleSaveLayout}>
              Save Layout
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
