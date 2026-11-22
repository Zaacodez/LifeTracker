export type HabitRuleLike = {
  id: string;
  frequency_type: "daily" | "weekly_target" | "custom_days";
  target_per_period: number;
  scheduled_days: number[];
  grace_days_per_week: number;
};

export type HabitLogLike = {
  log_date: string;
  status: "completed" | "partial" | "skipped_grace";
};

export type HeatmapDayCell = {
  date: string;
  scheduled: boolean;
  status: "completed" | "partial" | "skipped_grace" | "none";
};

export type HabitMetrics = {
  consistency30dPct: number;
  currentStreak: number;
  graceDaysUsedThisWeek: number;
  graceDaysRemainingThisWeek: number;
  todayStatus: "completed" | "partial" | "skipped_grace" | "none";
  last30Days: HeatmapDayCell[];
};

function parseUtcDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(y!, (m ?? 1) - 1, d ?? 1));
}

function shiftDate(dateStr: string, deltaDays: number): string {
  const dt = parseUtcDate(dateStr);
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  return dt.toISOString().slice(0, 10);
}

function getIsoWeekday(dateStr: string): number {
  const day = parseUtcDate(dateStr).getUTCDay();
  return day === 0 ? 7 : day;
}

function getIsoWeekKey(dateStr: string): string {
  const dt = parseUtcDate(dateStr);
  const dayNum = dt.getUTCDay() || 7;
  dt.setUTCDate(dt.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(dt.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((dt.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
  return `${dt.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}

function isScheduledDay(habit: HabitRuleLike, dateStr: string): boolean {
  if (habit.frequency_type === "daily") return true;
  const isoDay = getIsoWeekday(dateStr);
  return habit.scheduled_days.includes(isoDay);
}

/**
 * Evaluates compassionate habit consistency and streak metrics.
 * - Rolling 30-day consistency % is the primary health indicator.
 * - Non-scheduled rest days never break a streak.
 * - Up to `grace_days_per_week` missed or `skipped_grace` days per ISO week preserve the streak.
 */
export function evaluateHabitMetrics(
  habit: HabitRuleLike,
  logs: readonly HabitLogLike[],
  todayLocalDate: string,
): HabitMetrics {
  const logByDate = new Map<string, HabitLogLike["status"]>();
  for (const log of logs) {
    logByDate.set(log.log_date, log.status);
  }

  // Build 30-day heatmap and consistency rate
  const last30Days: HeatmapDayCell[] = [];
  let denominator = 0;
  let credit = 0;

  for (let offset = 29; offset >= 0; offset -= 1) {
    const date = shiftDate(todayLocalDate, -offset);
    const scheduled = isScheduledDay(habit, date);
    const status = logByDate.get(date) ?? "none";
    last30Days.push({ date, scheduled, status });

    if (scheduled) {
      if (status === "skipped_grace") {
        // Explicit grace day is neutral in rolling consistency
        continue;
      }
      denominator += 1;
      if (status === "completed") credit += 1;
      else if (status === "partial") credit += 0.5;
    } else if (status === "completed") {
      credit += 1;
      denominator += 1;
    }
  }

  const effectiveDenominator =
    habit.frequency_type === "weekly_target"
      ? Math.max(1, Math.round((habit.target_per_period / 7) * 30))
      : denominator;

  const consistency30dPct =
    effectiveDenominator > 0
      ? Math.min(100, Math.round((credit / effectiveDenominator) * 100))
      : 0;

  // Compassionate streak calculation (up to 180 days back)
  let currentStreak = 0;
  const graceUsedByWeek = new Map<string, number>();
  const todayStatus = logByDate.get(todayLocalDate) ?? "none";

  const startOffset = todayStatus === "none" ? 1 : 0;

  for (let offset = startOffset; offset < 180; offset -= -1) {
    const date = shiftDate(todayLocalDate, -offset);
    const scheduled = isScheduledDay(habit, date);
    const status = logByDate.get(date) ?? "none";

    if (!scheduled) {
      if (status === "completed" || status === "partial") {
        currentStreak += 1;
      }
      continue;
    }

    if (status === "completed" || status === "partial") {
      currentStreak += 1;
      continue;
    }

    const weekKey = getIsoWeekKey(date);
    const used = graceUsedByWeek.get(weekKey) ?? 0;

    if (used < habit.grace_days_per_week) {
      graceUsedByWeek.set(weekKey, used + 1);
      continue;
    }

    break;
  }

  // Count grace used during the active ISO week (Mon..today)
  const currentWeekKey = getIsoWeekKey(todayLocalDate);
  let graceDaysUsedThisWeek = 0;
  const todayIsoWeekday = getIsoWeekday(todayLocalDate);
  for (let dayBack = 0; dayBack < todayIsoWeekday; dayBack += 1) {
    const date = shiftDate(todayLocalDate, -dayBack);
    if (getIsoWeekKey(date) !== currentWeekKey) continue;
    const scheduled = isScheduledDay(habit, date);
    const status = logByDate.get(date) ?? "none";
    if (status === "skipped_grace") {
      graceDaysUsedThisWeek += 1;
    } else if (dayBack > 0 && scheduled && status === "none") {
      graceDaysUsedThisWeek += 1;
    }
  }

  const graceDaysRemainingThisWeek = Math.max(
    0,
    habit.grace_days_per_week - graceDaysUsedThisWeek,
  );

  return {
    consistency30dPct,
    currentStreak,
    graceDaysUsedThisWeek,
    graceDaysRemainingThisWeek,
    todayStatus,
    last30Days,
  };
}
