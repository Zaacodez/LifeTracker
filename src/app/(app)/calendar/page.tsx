import type { Metadata } from "next";
import { getLocalDateString, getLocalDayBoundsUtc } from "@/lib/dates";
import { requireUser } from "@/lib/supabase/server";
import { CalendarWorkspace } from "@/modules/calendar/components/calendar-workspace";
import { getCalendarWindowData } from "@/modules/calendar/queries";
import { getCurrentProfile } from "@/modules/settings/queries";

export const metadata: Metadata = { title: "Calendar" };

function parseView(raw?: string): "month" | "week" | "day" {
  if (raw === "week" || raw === "day") return raw;
  return "month";
}

function addDaysIso(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(y!, (m ?? 1) - 1, (d ?? 1) + days)).toISOString().slice(0, 10);
}

export default async function CalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; date?: string; new?: string }>;
}) {
  const [{ supabase, user }, params] = await Promise.all([requireUser(), searchParams]);
  const profile = await getCurrentProfile(supabase, user.id);
  const timeZone = profile?.timezone ?? "UTC";
  const todayDate = getLocalDateString(new Date(), timeZone);
  const anchorDate =
    params.date && /^\d{4}-\d{2}-\d{2}$/.test(params.date) ? params.date : todayDate;
  const view = parseView(params.view);

  const startLocal =
    view === "month"
      ? addDaysIso(`${anchorDate.slice(0, 7)}-01`, -7)
      : view === "week"
        ? addDaysIso(anchorDate, -7)
        : anchorDate;
  const endLocal =
    view === "month"
      ? addDaysIso(`${anchorDate.slice(0, 7)}-01`, 42)
      : view === "week"
        ? addDaysIso(anchorDate, 7)
        : anchorDate;

  const { startUtc } = getLocalDayBoundsUtc(startLocal, timeZone);
  const { endUtc } = getLocalDayBoundsUtc(endLocal, timeZone);

  const items = await getCalendarWindowData(supabase, user.id, startUtc, endUtc, timeZone);

  return (
    <CalendarWorkspace
      items={items}
      anchorDate={anchorDate}
      todayDate={todayDate}
      view={view}
      initialOpenCreate={params.new === "1"}
    />
  );
}
