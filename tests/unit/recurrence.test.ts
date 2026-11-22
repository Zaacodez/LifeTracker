import { describe, expect, it } from "vitest";
import {
  computeNextTaskOccurrence,
  detectScheduleConflicts,
  expandEventOccurrences,
  type BaseCalendarEventRecord,
} from "@/lib/recurrence";

describe("recurrence and conflict detection engine", () => {
  it("clamps month-end recurring task dates cleanly", () => {
    const jan31 = new Date("2026-01-31T10:00:00.000Z");
    const feb = computeNextTaskOccurrence(jan31, { frequency: "monthly", interval: 1 });
    expect(feb.toISOString()).toBe("2026-02-28T10:00:00.000Z");

    // Leap year clamping (2028)
    const leapJan31 = new Date("2028-01-31T10:00:00.000Z");
    const leapFeb = computeNextTaskOccurrence(leapJan31, { frequency: "monthly", interval: 1 });
    expect(leapFeb.toISOString()).toBe("2028-02-29T10:00:00.000Z");
  });

  it("expands recurring calendar events while honoring cancelled and moved exceptions", () => {
    const base: BaseCalendarEventRecord = {
      id: "ev-1",
      title: "Weekly Review",
      description: "",
      location: "",
      category: "work",
      color: "#2563EB",
      starts_at: "2026-11-02T09:00:00.000Z",
      ends_at: "2026-11-02T10:00:00.000Z",
      is_all_day: false,
      recurrence_rule: { frequency: "weekly", interval: 1 },
      parent_event_id: null,
      original_start_at: null,
      is_cancelled: false,
    };

    const exceptions: BaseCalendarEventRecord[] = [
      {
        ...base,
        id: "ex-cancel",
        parent_event_id: "ev-1",
        original_start_at: "2026-11-09T09:00:00.000Z",
        starts_at: "2026-11-09T09:00:00.000Z",
        ends_at: "2026-11-09T10:00:00.000Z",
        is_cancelled: true,
      },
      {
        ...base,
        id: "ex-move",
        title: "Rescheduled Review",
        parent_event_id: "ev-1",
        original_start_at: "2026-11-16T09:00:00.000Z",
        starts_at: "2026-11-16T14:00:00.000Z",
        ends_at: "2026-11-16T15:00:00.000Z",
        is_cancelled: false,
      },
    ];

    const expanded = expandEventOccurrences(
      base,
      new Date("2026-11-01T00:00:00.000Z"),
      new Date("2026-11-24T00:00:00.000Z"),
      exceptions,
    );

    expect(expanded.map((e) => e.startsAt.toISOString())).toEqual([
      "2026-11-02T09:00:00.000Z",
      "2026-11-16T14:00:00.000Z",
      "2026-11-23T09:00:00.000Z",
    ]);
    expect(expanded[1]?.title).toBe("Rescheduled Review");
  });

  it("detects half-open interval overlaps without flagging touching edges or self", () => {
    const existing = [
      {
        id: "a",
        title: "Standup",
        source: "event" as const,
        startsAt: new Date("2026-11-22T09:00:00Z"),
        endsAt: new Date("2026-11-22T10:00:00Z"),
      },
    ];

    // Touching boundary 10:00–11:00 is NOT a conflict
    expect(
      detectScheduleConflicts(
        { startsAt: new Date("2026-11-22T10:00:00Z"), endsAt: new Date("2026-11-22T11:00:00Z") },
        existing,
      ),
    ).toHaveLength(0);

    // Overlapping 09:30–10:30 IS a conflict
    expect(
      detectScheduleConflicts(
        { startsAt: new Date("2026-11-22T09:30:00Z"), endsAt: new Date("2026-11-22T10:30:00Z") },
        existing,
      ),
    ).toHaveLength(1);

    // Editing self does NOT self-conflict
    expect(
      detectScheduleConflicts(
        {
          id: "a",
          startsAt: new Date("2026-11-22T09:15:00Z"),
          endsAt: new Date("2026-11-22T10:15:00Z"),
        },
        existing,
      ),
    ).toHaveLength(0);
  });
});
