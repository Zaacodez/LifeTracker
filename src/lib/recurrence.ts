import { z } from "zod";

export const recurrenceRuleSchema = z.object({
  frequency: z.enum(["daily", "weekly", "monthly"]),
  interval: z.number().int().min(1).max(365).default(1),
  daysOfWeek: z.array(z.number().int().min(1).max(7)).optional(),
  until: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  count: z.number().int().min(1).max(365).optional(),
});

export type RecurrenceRule = z.infer<typeof recurrenceRuleSchema>;

function daysInUtcMonth(year: number, monthIndex0: number): number {
  return new Date(Date.UTC(year, monthIndex0 + 1, 0)).getUTCDate();
}

function addMonthsClamped(base: Date, months: number): Date {
  const targetYear = base.getUTCFullYear();
  const targetMonthTotal = base.getUTCMonth() + months;
  const normalizedYear = targetYear + Math.floor(targetMonthTotal / 12);
  const normalizedMonth = ((targetMonthTotal % 12) + 12) % 12;
  const clampedDay = Math.min(base.getUTCDate(), daysInUtcMonth(normalizedYear, normalizedMonth));

  return new Date(
    Date.UTC(
      normalizedYear,
      normalizedMonth,
      clampedDay,
      base.getUTCHours(),
      base.getUTCMinutes(),
      base.getUTCSeconds(),
      base.getUTCMilliseconds(),
    ),
  );
}

/**
 * Computes the next scheduled UTC timestamp for a recurring task upon completion.
 * Clamps month-end dates (e.g., Jan 31 + 1 month -> Feb 28/29).
 */
export function computeNextTaskOccurrence(baseDate: Date, rule: RecurrenceRule): Date {
  const interval = rule.interval ?? 1;

  if (rule.frequency === "daily") {
    return new Date(baseDate.getTime() + interval * 86_400_000);
  }

  if (rule.frequency === "weekly") {
    return new Date(baseDate.getTime() + interval * 7 * 86_400_000);
  }

  return addMonthsClamped(baseDate, interval);
}

export type BaseCalendarEventRecord = {
  id: string;
  title: string;
  description: string;
  location: string;
  category: string;
  color: string;
  starts_at: string;
  ends_at: string;
  is_all_day: boolean;
  recurrence_rule: unknown;
  parent_event_id: string | null;
  original_start_at: string | null;
  is_cancelled: boolean;
};

export type ExpandedEventOccurrence = {
  instanceId: string;
  eventId: string;
  title: string;
  description: string;
  location: string;
  category: string;
  color: string;
  startsAt: Date;
  endsAt: Date;
  isAllDay: boolean;
  isRecurring: boolean;
  originalStartAt: string | null;
};

const MAX_OCCURRENCES_PER_SERIES = 180;

/**
 * Expands a single calendar event (and its optional recurrence rule + exception rows)
 * across [windowStart, windowEnd).
 */
export function expandEventOccurrences(
  event: BaseCalendarEventRecord,
  windowStart: Date,
  windowEnd: Date,
  exceptions: readonly BaseCalendarEventRecord[] = [],
): ExpandedEventOccurrence[] {
  if (event.is_cancelled) return [];

  const baseStart = new Date(event.starts_at);
  const baseEnd = new Date(event.ends_at);
  const durationMs = Math.max(60_000, baseEnd.getTime() - baseStart.getTime());

  const parsedRule = event.recurrence_rule
    ? recurrenceRuleSchema.safeParse(event.recurrence_rule)
    : null;

  if (!parsedRule || !parsedRule.success) {
    if (baseStart < windowEnd && baseEnd > windowStart) {
      return [
        {
          instanceId: event.id,
          eventId: event.id,
          title: event.title,
          description: event.description,
          location: event.location,
          category: event.category,
          color: event.color,
          startsAt: baseStart,
          endsAt: baseEnd,
          isAllDay: event.is_all_day,
          isRecurring: false,
          originalStartAt: null,
        },
      ];
    }
    return [];
  }

  const rule = parsedRule.data;
  const exceptionByOrig = new Map<string, BaseCalendarEventRecord>();
  for (const ex of exceptions) {
    if (ex.parent_event_id === event.id && ex.original_start_at) {
      exceptionByOrig.set(new Date(ex.original_start_at).toISOString(), ex);
    }
  }

  const untilDate = rule.until ? new Date(`${rule.until}T23:59:59.999Z`) : null;
  const maxCount = rule.count ?? MAX_OCCURRENCES_PER_SERIES;

  const results: ExpandedEventOccurrence[] = [];
  let cursor = baseStart;
  let generated = 0;

  while (generated < maxCount && generated < MAX_OCCURRENCES_PER_SERIES) {
    if (untilDate && cursor > untilDate) break;
    if (cursor >= windowEnd) break;

    const origIso = cursor.toISOString();
    const override = exceptionByOrig.get(origIso);

    if (override) {
      if (!override.is_cancelled) {
        const ovStart = new Date(override.starts_at);
        const ovEnd = new Date(override.ends_at);
        if (ovStart < windowEnd && ovEnd > windowStart) {
          results.push({
            instanceId: `${event.id}:${origIso}`,
            eventId: event.id,
            title: override.title,
            description: override.description,
            location: override.location,
            category: override.category,
            color: override.color,
            startsAt: ovStart,
            endsAt: ovEnd,
            isAllDay: override.is_all_day,
            isRecurring: true,
            originalStartAt: origIso,
          });
        }
      }
    } else {
      const occEnd = new Date(cursor.getTime() + durationMs);
      if (cursor < windowEnd && occEnd > windowStart) {
        results.push({
          instanceId: `${event.id}:${origIso}`,
          eventId: event.id,
          title: event.title,
          description: event.description,
          location: event.location,
          category: event.category,
          color: event.color,
          startsAt: cursor,
          endsAt: occEnd,
          isAllDay: event.is_all_day,
          isRecurring: true,
          originalStartAt: origIso,
        });
      }
    }

    generated += 1;
    cursor = computeNextTaskOccurrence(cursor, rule);
  }

  return results;
}

export type ScheduleBlock = {
  id: string;
  title: string;
  source: "event" | "task";
  startsAt: Date;
  endsAt: Date;
};

/**
 * Returns overlapping timed schedule blocks using half-open interval intersection:
 * [A_start, A_end) overlaps [B_start, B_end) iff A_start < B_end && A_end > B_start.
 */
export function detectScheduleConflicts(
  candidate: { id?: string; startsAt: Date; endsAt: Date },
  existingBlocks: readonly ScheduleBlock[],
): ScheduleBlock[] {
  return existingBlocks.filter((block) => {
    if (candidate.id && block.id === candidate.id) return false;
    return candidate.startsAt < block.endsAt && candidate.endsAt > block.startsAt;
  });
}
