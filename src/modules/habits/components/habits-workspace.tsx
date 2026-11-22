"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Archive,
  Check,
  Flame,
  Plus,
  Repeat,
  ShieldCheck,
  Sparkles,
  Sun,
} from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/shared/empty-state";
import { StatCard } from "@/components/shared/stat-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import {
  archiveHabitAction,
  clearHabitCheckIn,
  createHabitAction,
  createRoutineAction,
  logHabitCheckIn,
} from "@/modules/habits/actions";
import type { HabitsWorkspaceData, HabitWithMetrics } from "@/modules/habits/queries";

const WEEKDAY_LABELS = [
  { day: 1, label: "Mon" },
  { day: 2, label: "Tue" },
  { day: 3, label: "Wed" },
  { day: 4, label: "Thu" },
  { day: 5, label: "Fri" },
  { day: 6, label: "Sat" },
  { day: 7, label: "Sun" },
];

export function HabitsWorkspace({
  data,
  initialOpenCreate = false,
}: {
  data: HabitsWorkspaceData;
  initialOpenCreate?: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = React.useTransition();
  const [routineFilter, setRoutineFilter] = React.useState<string>("all");
  const [createHabitOpen, setCreateHabitOpen] = React.useState(initialOpenCreate);
  const [createRoutineOpen, setCreateRoutineOpen] = React.useState(false);

  // Habit form state
  const [name, setName] = React.useState("");
  const [category, setCategory] = React.useState<HabitWithMetrics["category"]>("health");
  const [freqType, setFreqType] = React.useState<HabitWithMetrics["frequency_type"]>("daily");
  const [days, setDays] = React.useState<number[]>([1, 2, 3, 4, 5, 6, 7]);
  const [graceDays, setGraceDays] = React.useState("1");
  const [routineId, setRoutineId] = React.useState("none");
  const [goalId, setGoalId] = React.useState("none");
  const [reminderTime, setReminderTime] = React.useState("");

  // Routine form state
  const [routineName, setRoutineName] = React.useState("");
  const [routineTimeOfDay, setRoutineTimeOfDay] = React.useState<
    "morning" | "afternoon" | "evening" | "anytime"
  >("morning");

  const routineMap = React.useMemo(
    () => new Map(data.routines.map((r) => [r.id, r])),
    [data.routines],
  );
  const goalMap = React.useMemo(
    () => new Map(data.goals.map((g) => [g.id, g.title])),
    [data.goals],
  );

  const visibleHabits = data.habits.filter((h) => {
    if (routineFilter === "all") return true;
    if (routineFilter === "unassigned") return !h.routine_id;
    return h.routine_id === routineFilter;
  });

  const completedTodayCount = data.habits.filter((h) => h.metrics.todayStatus === "completed").length;

  function handleStatusAction(
    habit: HabitWithMetrics,
    nextStatus: "completed" | "partial" | "skipped_grace",
  ) {
    startTransition(async () => {
      if (habit.metrics.todayStatus === nextStatus) {
        const res = await clearHabitCheckIn(habit.id, data.todayDate);
        if (!res.ok) toast.error(res.error.message);
        else router.refresh();
        return;
      }

      const res = await logHabitCheckIn({
        habitId: habit.id,
        logDate: data.todayDate,
        status: nextStatus,
        note: "",
      });
      if (!res.ok) toast.error(res.error.message);
      else router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-ink">Habits & Routines</h2>
          <p className="text-sm text-ink-secondary">
            Rolling 30-day consistency and compassionate grace-day streaks built for sustainable
            progress.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => setCreateRoutineOpen(true)}>
            <Sun className="h-4 w-4" />
            <span>New Routine</span>
          </Button>
          <Button size="sm" onClick={() => setCreateHabitOpen(true)}>
            <Plus className="h-4 w-4" />
            <span>New Habit</span>
          </Button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="30-Day Consistency"
          value={`${data.averageConsistency30d}%`}
          sublabel="Rolling average across active habits"
          tone={data.averageConsistency30d >= 75 ? "positive" : "neutral"}
          icon={Sparkles}
        />
        <StatCard
          label="Completed Today"
          value={`${completedTodayCount} / ${data.habits.length}`}
          sublabel={`Local date ${data.todayDate}`}
          tone={
            data.habits.length > 0 && completedTodayCount === data.habits.length
              ? "positive"
              : "neutral"
          }
          icon={Check}
        />
        <StatCard
          label="Active Routines"
          value={String(data.routines.length)}
          sublabel="Morning, evening & focus groups"
          icon={Sun}
        />
      </div>

      {/* Routine Filter Pills */}
      {data.routines.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: "all", label: "All Habits" },
            ...data.routines.map((r) => ({ id: r.id, label: r.name })),
            { id: "unassigned", label: "Standalone" },
          ].map((pill) => (
            <button
              key={pill.id}
              type="button"
              onClick={() => setRoutineFilter(pill.id)}
              className={cn(
                "rounded-full border px-3 py-1 text-xs font-medium transition-colors cursor-pointer",
                routineFilter === pill.id
                  ? "border-brand bg-brand-subtle text-brand"
                  : "border-border-hairline bg-surface text-ink-secondary hover:bg-subtle",
              )}
            >
              {pill.label}
            </button>
          ))}
        </div>
      )}

      {/* Habit List + 30d Heatmaps */}
      {visibleHabits.length === 0 ? (
        <EmptyState
          icon={Repeat}
          title="No habits tracked yet"
          description="Create a daily or custom-day habit with built-in weekly grace days so missing one day never wipes out your momentum."
          action={
            <Button onClick={() => setCreateHabitOpen(true)}>
              <Plus className="h-4 w-4" />
              <span>Create First Habit</span>
            </Button>
          }
        />
      ) : (
        <div className="space-y-3">
          {visibleHabits.map((habit) => {
            const { metrics } = habit;
            const routine = habit.routine_id ? routineMap.get(habit.routine_id) : null;
            const linkedGoal = habit.goal_id ? goalMap.get(habit.goal_id) : null;

            return (
              <Card key={habit.id}>
                <CardContent className="p-4 space-y-3">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold text-ink">{habit.name}</h3>
                        <Badge variant="default" className="capitalize">
                          {habit.category}
                        </Badge>
                        {routine && <Badge variant="outline">{routine.name}</Badge>}
                        {linkedGoal && <Badge variant="brand">Goal: {linkedGoal}</Badge>}
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-xs text-ink-secondary font-mono tabular-nums">
                        <span className="inline-flex items-center gap-1 text-positive font-semibold">
                          {metrics.consistency30dPct}% (30d)
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Flame className="h-3.5 w-3.5 text-warning" />
                          {metrics.currentStreak}d streak
                        </span>
                        <span className="inline-flex items-center gap-1 text-ink-muted">
                          <ShieldCheck className="h-3.5 w-3.5 text-brand" />
                          {metrics.graceDaysRemainingThisWeek} grace left this week
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <Button
                        size="sm"
                        disabled={isPending}
                        variant={metrics.todayStatus === "completed" ? "default" : "secondary"}
                        onClick={() => handleStatusAction(habit, "completed")}
                        className={cn(
                          "h-8 text-xs",
                          metrics.todayStatus === "completed" && "bg-positive hover:bg-positive/90",
                        )}
                      >
                        <Check className="h-3.5 w-3.5" />
                        <span>Done</span>
                      </Button>
                      <Button
                        size="sm"
                        disabled={isPending}
                        variant={metrics.todayStatus === "partial" ? "default" : "secondary"}
                        onClick={() => handleStatusAction(habit, "partial")}
                        className="h-8 text-xs"
                      >
                        Partial
                      </Button>
                      <Button
                        size="sm"
                        disabled={isPending}
                        variant={metrics.todayStatus === "skipped_grace" ? "default" : "secondary"}
                        onClick={() => handleStatusAction(habit, "skipped_grace")}
                        className="h-8 text-xs"
                      >
                        Use Grace
                      </Button>
                      <button
                        type="button"
                        aria-label={`Archive ${habit.name}`}
                        onClick={() => {
                          startTransition(async () => {
                            await archiveHabitAction(habit.id);
                            toast.success("Habit archived");
                            router.refresh();
                          });
                        }}
                        className="ml-1 rounded p-1.5 text-ink-muted hover:bg-subtle hover:text-danger cursor-pointer"
                      >
                        <Archive className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* 30-Day Contribution Heatmap */}
                  <div className="flex items-center gap-1 overflow-x-auto pt-1">
                    {metrics.last30Days.map((cell) => (
                      <div
                        key={cell.date}
                        title={`${cell.date}: ${cell.status}`}
                        className={cn(
                          "h-4 w-4 shrink-0 rounded-[3px] border",
                          cell.status === "completed" &&
                            "border-emerald-600 bg-positive",
                          cell.status === "partial" &&
                            "border-emerald-300 bg-emerald-200 dark:bg-emerald-900",
                          cell.status === "skipped_grace" &&
                            "border-amber-300 bg-amber-100 dark:bg-amber-950",
                          cell.status === "none" &&
                            (cell.scheduled
                              ? "border-border-hairline bg-subtle"
                              : "border-transparent bg-subtle/40"),
                        )}
                      />
                    ))}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Create Habit Dialog */}
      <Dialog open={createHabitOpen} onOpenChange={setCreateHabitOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>New Habit</DialogTitle>
            <DialogDescription>
              Configure schedule days and weekly grace allowance for compassionate streaks.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            <div>
              <Label htmlFor="h-name">Habit Name</Label>
              <Input
                id="h-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Morning Run 5km"
                className="mt-1.5"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label>Category</Label>
                <Select
                  value={category}
                  onValueChange={(v) => setCategory(v as HabitWithMetrics["category"])}
                >
                  <SelectTrigger className="mt-1.5">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="health">Health</SelectItem>
                    <SelectItem value="mindfulness">Mindfulness</SelectItem>
                    <SelectItem value="learning">Learning</SelectItem>
                    <SelectItem value="productivity">Productivity</SelectItem>
                    <SelectItem value="finance">Finance</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Frequency</Label>
                <Select
                  value={freqType}
                  onValueChange={(v) => setFreqType(v as HabitWithMetrics["frequency_type"])}
                >
                  <SelectTrigger className="mt-1.5">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="daily">Daily</SelectItem>
                    <SelectItem value="custom_days">Custom Days</SelectItem>
                    <SelectItem value="weekly_target">Weekly Target</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {freqType !== "daily" && (
              <div>
                <Label>Scheduled Weekdays</Label>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {WEEKDAY_LABELS.map((item) => {
                    const selected = days.includes(item.day);
                    return (
                      <button
                        key={item.day}
                        type="button"
                        onClick={() =>
                          setDays((prev) =>
                            prev.includes(item.day)
                              ? prev.length > 1
                                ? prev.filter((d) => d !== item.day)
                                : prev
                              : [...prev, item.day].sort((a, b) => a - b),
                          )
                        }
                        className={cn(
                          "rounded-md border px-2.5 py-1 text-xs font-medium cursor-pointer",
                          selected
                            ? "border-brand bg-brand-subtle text-brand"
                            : "border-border-hairline text-ink-secondary",
                        )}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label>Grace Days / Week (0–3)</Label>
                <Select value={graceDays} onValueChange={setGraceDays}>
                  <SelectTrigger className="mt-1.5">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="0">0 (Strict)</SelectItem>
                    <SelectItem value="1">1 Grace Day (Recommended)</SelectItem>
                    <SelectItem value="2">2 Grace Days</SelectItem>
                    <SelectItem value="3">3 Grace Days</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="h-rem">Reminder Time (optional)</Label>
                <Input
                  id="h-rem"
                  type="time"
                  value={reminderTime}
                  onChange={(e) => setReminderTime(e.target.value)}
                  className="mt-1.5"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label>Routine</Label>
                <Select value={routineId} onValueChange={setRoutineId}>
                  <SelectTrigger className="mt-1.5">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Standalone</SelectItem>
                    {data.routines.map((r) => (
                      <SelectItem key={r.id} value={r.id}>
                        {r.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Linked Goal</Label>
                <Select value={goalId} onValueChange={setGoalId}>
                  <SelectTrigger className="mt-1.5">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No goal</SelectItem>
                    {data.goals.map((g) => (
                      <SelectItem key={g.id} value={g.id}>
                        {g.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="secondary" onClick={() => setCreateHabitOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={isPending}
              onClick={() => {
                startTransition(async () => {
                  const res = await createHabitAction({
                    name,
                    category,
                    frequencyType: freqType,
                    targetPerPeriod: freqType === "weekly_target" ? days.length : 1,
                    scheduledDays: freqType === "daily" ? [1, 2, 3, 4, 5, 6, 7] : days,
                    graceDaysPerWeek: Number(graceDays) || 1,
                    routineId: routineId === "none" ? null : routineId,
                    goalId: goalId === "none" ? null : goalId,
                    reminderTime: reminderTime || null,
                  });
                  if (!res.ok) toast.error(res.error.message);
                  else {
                    setName("");
                    setCreateHabitOpen(false);
                    toast.success("Habit created");
                    router.refresh();
                  }
                });
              }}
            >
              Create Habit
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Create Routine Dialog */}
      <Dialog open={createRoutineOpen} onOpenChange={setCreateRoutineOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>New Routine Template</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label htmlFor="r-name">Name</Label>
              <Input
                id="r-name"
                value={routineName}
                onChange={(e) => setRoutineName(e.target.value)}
                placeholder="Morning Routine"
                className="mt-1.5"
              />
            </div>
            <div>
              <Label>Time of Day</Label>
              <Select
                value={routineTimeOfDay}
                onValueChange={(v) => setRoutineTimeOfDay(v as typeof routineTimeOfDay)}
              >
                <SelectTrigger className="mt-1.5">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="morning">Morning</SelectItem>
                  <SelectItem value="afternoon">Afternoon</SelectItem>
                  <SelectItem value="evening">Evening</SelectItem>
                  <SelectItem value="anytime">Anytime</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setCreateRoutineOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={isPending}
              onClick={() => {
                startTransition(async () => {
                  const res = await createRoutineAction({
                    name: routineName,
                    timeOfDay: routineTimeOfDay,
                    description: "",
                  });
                  if (!res.ok) toast.error(res.error.message);
                  else {
                    setRoutineName("");
                    setCreateRoutineOpen(false);
                    toast.success("Routine created");
                    router.refresh();
                  }
                });
              }}
            >
              Save Routine
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
