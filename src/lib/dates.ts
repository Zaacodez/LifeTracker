export const COMMON_TIMEZONES = [
  "UTC",
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "America/Toronto",
  "America/Sao_Paulo",
  "Europe/London",
  "Europe/Berlin",
  "Europe/Paris",
  "Asia/Dubai",
  "Asia/Kolkata",
  "Asia/Bangkok",
  "Asia/Jakarta",
  "Asia/Singapore",
  "Asia/Tokyo",
  "Asia/Seoul",
  "Australia/Sydney",
] as const;

export const SUPPORTED_CURRENCIES = [
  { code: "USD", label: "USD — US Dollar ($)" },
  { code: "EUR", label: "EUR — Euro (€)" },
  { code: "GBP", label: "GBP — British Pound (£)" },
  { code: "IDR", label: "IDR — Indonesian Rupiah (Rp)" },
  { code: "SGD", label: "SGD — Singapore Dollar (S$)" },
  { code: "JPY", label: "JPY — Japanese Yen (¥)" },
  { code: "AUD", label: "AUD — Australian Dollar (A$)" },
  { code: "CAD", label: "CAD — Canadian Dollar (C$)" },
] as const;

const LOCAL_DATE_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isValidTimeZone(timeZone: string): boolean {
  if (!timeZone || typeof timeZone !== "string") return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone });
    return true;
  } catch {
    return false;
  }
}

function safeTimeZone(timeZone: string): string {
  return isValidTimeZone(timeZone) ? timeZone : "UTC";
}

function getDateTimeParts(date: Date, timeZone: string) {
  const tz = safeTimeZone(timeZone);
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });

  const parts = formatter.formatToParts(date);
  const read = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((p) => p.type === type)?.value ?? "0");

  return {
    year: read("year"),
    month: read("month"),
    day: read("day"),
    hour: read("hour"),
    minute: read("minute"),
    second: read("second"),
  };
}

export function getLocalDateString(date: Date, timeZone: string): string {
  const { year, month, day } = getDateTimeParts(date, timeZone);
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function getMonthStartDate(date: Date, timeZone: string): string {
  const { year, month } = getDateTimeParts(date, timeZone);
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-01`;
}

function getTimeZoneOffsetMs(instant: Date, timeZone: string): number {
  const parts = getDateTimeParts(instant, timeZone);
  const asUtc = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
    0,
  );
  // Strip milliseconds from instant for exact second comparison
  const truncatedInstant = Math.floor(instant.getTime() / 1000) * 1000;
  return asUtc - truncatedInstant;
}

function localMidnightToUtc(year: number, month: number, day: number, timeZone: string): Date {
  const tz = safeTimeZone(timeZone);
  const utcGuessMs = Date.UTC(year, month - 1, day, 0, 0, 0, 0);
  const offset1 = getTimeZoneOffsetMs(new Date(utcGuessMs), tz);
  const candidate1 = new Date(utcGuessMs - offset1);
  // Refine once so DST transitions at midnight/early morning resolve accurately
  const offset2 = getTimeZoneOffsetMs(candidate1, tz);
  return new Date(utcGuessMs - offset2);
}

/**
 * Computes exact [startUtc, endUtc) bounds for a YYYY-MM-DD calendar date in `timeZone`.
 * Handles 23-hour and 25-hour DST transition days accurately.
 */
export function getLocalDayBoundsUtc(
  localDate: string,
  timeZone: string,
): { startUtc: Date; endUtc: Date } {
  const match = LOCAL_DATE_REGEX.exec(localDate);
  if (!match) {
    throw new Error(`Invalid local date format "${localDate}". Expected YYYY-MM-DD.`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  const startUtc = localMidnightToUtc(year, month, day, timeZone);
  const nextCal = new Date(Date.UTC(year, month - 1, day + 1));
  const endUtc = localMidnightToUtc(
    nextCal.getUTCFullYear(),
    nextCal.getUTCMonth() + 1,
    nextCal.getUTCDate(),
    timeZone,
  );

  return { startUtc, endUtc };
}

export function getGreetingForTimezone(timeZone: string, now: Date = new Date()): string {
  const { hour } = getDateTimeParts(now, timeZone);
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export function formatDisplayDate(timeZone: string, now: Date = new Date(), locale = "en-US"): string {
  const tz = safeTimeZone(timeZone);
  try {
    return new Intl.DateTimeFormat(locale, {
      timeZone: tz,
      weekday: "long",
      month: "short",
      day: "numeric",
    }).format(now);
  } catch {
    return new Intl.DateTimeFormat("en-US", {
      timeZone: tz,
      weekday: "long",
      month: "short",
      day: "numeric",
    }).format(now);
  }
}
