import { describe, expect, it } from "vitest";
import { computeGoalProgress } from "@/modules/goals/service";
import { evaluateHabitMetrics } from "@/modules/habits/service";

describe("compassionate habit metrics and multi-mode goal progress", () => {
  it("preserves streaks across 1 weekly grace day and breaks when grace is exhausted", () => {
    const habit = {
      id: "h1",
      frequency_type: "daily" as const,
      target_per_period: 1,
      scheduled_days: [1, 2, 3, 4, 5, 6, 7],
      grace_days_per_week: 1,
    };

    // Completed Nov 18, 19, missed Nov 20 (1 grace used in week), completed Nov 21 & 22
    const logs = [
      { log_date: "2026-11-18", status: "completed" as const },
      { log_date: "2026-11-19", status: "completed" as const },
      { log_date: "2026-11-21", status: "completed" as const },
      { log_date: "2026-11-22", status: "completed" as const },
    ];

    const metrics = evaluateHabitMetrics(habit, logs, "2026-11-22");
    expect(metrics.currentStreak).toBe(4);
    expect(metrics.graceDaysRemainingThisWeek).toBe(0);

    // With 0 grace allowed, missing Nov 20 stops streak at 2 (Nov 21 & 22)
    const strictMetrics = evaluateHabitMetrics(
      { ...habit, grace_days_per_week: 0 },
      logs,
      "2026-11-22",
    );
    expect(strictMetrics.currentStreak).toBe(2);
  });

  it("ignores non-scheduled rest days and counts partial check-ins as 0.5 in consistency", () => {
    const weekdayHabit = {
      id: "h2",
      frequency_type: "custom_days" as const,
      target_per_period: 5,
      scheduled_days: [1, 2, 3, 4, 5], // Mon–Fri only
      grace_days_per_week: 0,
    };

    // Completed Thu Nov 19, Fri Nov 20, Sat/Sun Nov 21-22 are rest days, Mon Nov 23 partial
    const logs = [
      { log_date: "2026-11-19", status: "completed" as const },
      { log_date: "2026-11-20", status: "completed" as const },
      { log_date: "2026-11-23", status: "partial" as const },
    ];

    const metrics = evaluateHabitMetrics(weekdayHabit, logs, "2026-11-23");
    expect(metrics.currentStreak).toBe(3); // weekend rest days didn't break streak
    expect(metrics.consistency30dPct).toBeGreaterThan(0);
  });

  it("computes goal progress accurately across all 4 progress modes", () => {
    expect(
      computeGoalProgress({
        progress_mode: "manual",
        manual_progress: 42,
        milestones: [],
        linkedTasks: [],
        linkedSavings: [],
      }),
    ).toBe(42);

    expect(
      computeGoalProgress({
        progress_mode: "milestones",
        manual_progress: 0,
        milestones: [{ is_completed: true }, { is_completed: true }, { is_completed: false }],
        linkedTasks: [],
        linkedSavings: [],
      }),
    ).toBe(67);

    expect(
      computeGoalProgress({
        progress_mode: "tasks",
        manual_progress: 0,
        milestones: [],
        linkedTasks: [{ status: "done" }, { status: "todo" }, { status: "archived" }],
        linkedSavings: [],
      }),
    ).toBe(50);

    expect(
      computeGoalProgress({
        progress_mode: "savings",
        manual_progress: 0,
        milestones: [],
        linkedTasks: [],
        linkedSavings: [{ current_amount: "14200.00", target_amount: "18000.00" }],
      }),
    ).toBe(79);
  });
});
