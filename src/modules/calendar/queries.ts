import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getLocalDateString } from "@/lib/dates";
import { expandEventOccurrences } from "@/lib/recurrence";
import type { Database } from "@/lib/supabase/database.types";

export type CalendarLayer = "event" | "task" | "habit" | "bill" | "goal";

export type ProjectedCalendarItem = {
  id: string;
  sourceId: string;
  layer: CalendarLayer;
  title: string;
  startsAt: string;
  endsAt: string;
  localDate: string;
  isAllDay: boolean;
  color: string;
  subtitle?: string;
  isRecurring?: boolean;
  originalStartAt?: string | null;
  href: string;
};

function getIsoWeekdayFromLocalDate(localDate: string): number {
  const [y, m, d] = localDate.split("-").map(Number);
  const utcDay = new Date(Date.UTC(y!, (m ?? 1) - 1, d ?? 1)).getUTCDay();
  return utcDay === 0 ? 7 : utcDay;
}

function enumerateLocalDates(startDate: string, endDate: string): string[] {
  const dates: string[] = [];
  const [sy, sm, sd] = startDate.split("-").map(Number);
  const [ey, em, ed] = endDate.split("-").map(Number);
  const cur = new Date(Date.UTC(sy!, (sm ?? 1) - 1, sd ?? 1));
  const end = new Date(Date.UTC(ey!, (em ?? 1) - 1, ed ?? 1));

  let guard = 0;
  while (cur <= end && guard < 95) {
    const iso = cur.toISOString().slice(0, 10);
    dates.push(iso);
    cur.setUTCDate(cur.getUTCDate() + 1);
    guard += 1;
  }
  return dates;
}

export async function getCalendarWindowData(
  supabase: SupabaseClient<Database>,
  userId: string,
  windowStartUtc: Date,
  windowEndUtc: Date,
  timeZone: string,
): Promise<ProjectedCalendarItem[]> {
  const endIso = windowEndUtc.toISOString();
  const startLocalDate = getLocalDateString(windowStartUtc, timeZone);
  const endLocalDate = getLocalDateString(windowEndUtc, timeZone);

  const [eventsRes, tasksRes, habitsRes, billsRes, goalsRes, milestonesRes] = await Promise.all([
    supabase
      .from("calendar_events")
      .select("*")
      .eq("user_id", userId)
      .lt("starts_at", endIso),
    supabase
      .from("tasks")
      .select("id, title, status, priority, due_at, scheduled_start_at, scheduled_end_at")
      .eq("user_id", userId)
      .neq("status", "archived"),
    supabase
      .from("habits")
      .select("id, name, scheduled_days, reminder_time")
      .eq("user_id", userId)
      .eq("is_archived", false),
    supabase
      .from("recurring_transactions")
      .select("id, merchant_or_title, amount, type, next_run_date")
      .eq("user_id", userId)
      .eq("is_active", true)
      .gte("next_run_date", startLocalDate)
      .lte("next_run_date", endLocalDate),
    supabase
      .from("goals")
      .select("id, title, target_date")
      .eq("user_id", userId)
      .eq("status", "active")
      .gte("target_date", startLocalDate)
      .lte("target_date", endLocalDate),
    supabase
      .from("goal_milestones")
      .select("id, goal_id, title, due_date, is_completed")
      .eq("user_id", userId)
      .eq("is_completed", false)
      .gte("due_date", startLocalDate)
      .lte("due_date", endLocalDate),
  ]);

  const items: ProjectedCalendarItem[] = [];

  // 1. Calendar Events (with recurrence expansion & exceptions)
  const allEvents = eventsRes.data ?? [];
  const baseEvents = allEvents.filter((e) => !e.parent_event_id);
  const exceptions = allEvents.filter((e) => Boolean(e.parent_event_id));

  for (const ev of baseEvents) {
    const occurrences = expandEventOccurrences(ev, windowStartUtc, windowEndUtc, exceptions);
    for (const occ of occurrences) {
      items.push({
        id: `event:${occ.instanceId}`,
        sourceId: occ.eventId,
        layer: "event",
        title: occ.title,
        startsAt: occ.startsAt.toISOString(),
        endsAt: occ.endsAt.toISOString(),
        localDate: getLocalDateString(occ.startsAt, timeZone),
        isAllDay: occ.isAllDay,
        color: occ.color,
        subtitle: occ.location || occ.category,
        isRecurring: occ.isRecurring,
        originalStartAt: occ.originalStartAt,
        href: "/calendar",
      });
    }
  }

  // 2. Tasks (scheduled timeblocks + due dates)
  for (const task of tasksRes.data ?? []) {
    if (task.scheduled_start_at && task.scheduled_end_at) {
      const s = new Date(task.scheduled_start_at);
      const e = new Date(task.scheduled_end_at);
      if (s < windowEndUtc && e > windowStartUtc) {
        items.push({
          id: `task-block:${task.id}`,
          sourceId: task.id,
          layer: "task",
          title: task.title,
          startsAt: task.scheduled_start_at,
          endsAt: task.scheduled_end_at,
          localDate: getLocalDateString(s, timeZone),
          isAllDay: false,
          color: task.status === "done" ? "#059669" : "#2563EB",
          subtitle: `Task · ${task.priority}`,
          href: "/tasks",
        });
      }
    } else if (task.due_at) {
      const due = new Date(task.due_at);
      if (due >= windowStartUtc && due < windowEndUtc) {
        items.push({
          id: `task-due:${task.id}`,
          sourceId: task.id,
          layer: "task",
          title: task.title,
          startsAt: task.due_at,
          endsAt: new Date(due.getTime() + 30 * 60_000).toISOString(),
          localDate: getLocalDateString(due, timeZone),
          isAllDay: true,
          color: task.status === "done" ? "#059669" : "#D97706",
          subtitle: `Due · ${task.priority}`,
          href: "/tasks",
        });
      }
    }
  }

  // 3. Habits (projected on scheduled days within window)
  const localDates = enumerateLocalDates(startLocalDate, endLocalDate);
  for (const habit of habitsRes.data ?? []) {
    for (const dateStr of localDates) {
      const isoDay = getIsoWeekdayFromLocalDate(dateStr);
      if (habit.scheduled_days.includes(isoDay)) {
        items.push({
          id: `habit:${habit.id}:${dateStr}`,
          sourceId: habit.id,
          layer: "habit",
          title: habit.name,
          startsAt: `${dateStr}T${habit.reminder_time ?? "08:00:00"}Z`,
          endsAt: `${dateStr}T${habit.reminder_time ?? "08:30:00"}Z`,
          localDate: dateStr,
          isAllDay: !habit.reminder_time,
          color: "#059669",
          subtitle: habit.reminder_time ? `Habit · ${habit.reminder_time.slice(0, 5)}` : "Habit",
          href: "/habits",
        });
      }
    }
  }

  // 4. Recurring Bills / Income
  for (const bill of billsRes.data ?? []) {
    items.push({
      id: `bill:${bill.id}:${bill.next_run_date}`,
      sourceId: bill.id,
      layer: "bill",
      title: `${bill.merchant_or_title} (${bill.amount})`,
      startsAt: `${bill.next_run_date}T09:00:00Z`,
      endsAt: `${bill.next_run_date}T09:30:00Z`,
      localDate: bill.next_run_date,
      isAllDay: true,
      color: bill.type === "income" ? "#059669" : "#DC2626",
      subtitle: bill.type === "income" ? "Expected Income" : "Recurring Bill",
      href: "/finance",
    });
  }

  // 5. Goals & Milestones Deadlines
  for (const goal of goalsRes.data ?? []) {
    if (!goal.target_date) continue;
    items.push({
      id: `goal:${goal.id}`,
      sourceId: goal.id,
      layer: "goal",
      title: `Goal: ${goal.title}`,
      startsAt: `${goal.target_date}T00:00:00Z`,
      endsAt: `${goal.target_date}T23:59:59Z`,
      localDate: goal.target_date,
      isAllDay: true,
      color: "#475569",
      subtitle: "Goal Target",
      href: "/goals",
    });
  }

  for (const ms of milestonesRes.data ?? []) {
    if (!ms.due_date) continue;
    items.push({
      id: `milestone:${ms.id}`,
      sourceId: ms.goal_id,
      layer: "goal",
      title: `Milestone: ${ms.title}`,
      startsAt: `${ms.due_date}T00:00:00Z`,
      endsAt: `${ms.due_date}T23:59:59Z`,
      localDate: ms.due_date,
      isAllDay: true,
      color: "#475569",
      subtitle: "Goal Milestone",
      href: "/goals",
    });
  }

  items.sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  return items;
}
