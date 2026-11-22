import { describe, expect, it } from "vitest";
import {
  getGreetingForTimezone,
  getLocalDateString,
  getLocalDayBoundsUtc,
  getMonthStartDate,
  isValidTimeZone,
} from "@/lib/dates";

describe("timezone and calendar date utilities", () => {
  it("validates IANA timezones accurately", () => {
    expect(isValidTimeZone("UTC")).toBe(true);
    expect(isValidTimeZone("Asia/Jakarta")).toBe(true);
    expect(isValidTimeZone("America/New_York")).toBe(true);
    expect(isValidTimeZone("Mars/Olympus_Mons")).toBe(false);
    expect(isValidTimeZone("")).toBe(false);
  });

  it("maps UTC instants to user-local calendar dates across day boundaries", () => {
    const instant = new Date("2026-11-22T18:30:00.000Z");
    expect(getLocalDateString(instant, "UTC")).toBe("2026-11-22");
    expect(getLocalDateString(instant, "Asia/Jakarta")).toBe("2026-11-23");
    expect(getMonthStartDate(instant, "Asia/Jakarta")).toBe("2026-11-01");
  });

  it("computes exact UTC bounds for normal and DST transition days", () => {
    const standard = getLocalDayBoundsUtc("2026-01-15", "America/New_York");
    expect((standard.endUtc.getTime() - standard.startUtc.getTime()) / 3600000).toBe(24);

    // US Spring Forward (23-hour day)
    const springForward = getLocalDayBoundsUtc("2026-03-08", "America/New_York");
    expect((springForward.endUtc.getTime() - springForward.startUtc.getTime()) / 3600000).toBe(23);

    // US Fall Back (25-hour day)
    const fallBack = getLocalDayBoundsUtc("2026-11-01", "America/New_York");
    expect((fallBack.endUtc.getTime() - fallBack.startUtc.getTime()) / 3600000).toBe(25);
  });

  it("returns appropriate greetings by local hour", () => {
    expect(getGreetingForTimezone("UTC", new Date("2026-11-22T09:00:00Z"))).toBe("Good morning");
    expect(getGreetingForTimezone("UTC", new Date("2026-11-22T14:00:00Z"))).toBe("Good afternoon");
    expect(getGreetingForTimezone("UTC", new Date("2026-11-22T20:00:00Z"))).toBe("Good evening");
  });
});
