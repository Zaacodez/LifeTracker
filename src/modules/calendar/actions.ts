"use server";

import { revalidatePath } from "next/cache";
import { fail, mapZodError, ok, type ActionResult } from "@/lib/errors";
import { detectScheduleConflicts, type ScheduleBlock } from "@/lib/recurrence";
import type { Json } from "@/lib/supabase/database.types";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  createCalendarEventSchema,
  deleteCalendarEventSchema,
  updateCalendarEventSchema,
  type CreateCalendarEventInput,
  type DeleteCalendarEventInput,
  type UpdateCalendarEventInput,
} from "./schema";

async function checkCalendarOverlaps(
  supabase: NonNullable<Awaited<ReturnType<typeof createServerSupabaseClient>>>,
  userId: string,
  startsAtIso: string,
  endsAtIso: string,
  excludeEventId?: string,
): Promise<ScheduleBlock[]> {
  const [eventsRes, tasksRes] = await Promise.all([
    supabase
      .from("calendar_events")
      .select("id, title, starts_at, ends_at")
      .eq("user_id", userId)
      .eq("is_all_day", false)
      .eq("is_cancelled", false)
      .lt("starts_at", endsAtIso)
      .gt("ends_at", startsAtIso),
    supabase
      .from("tasks")
      .select("id, title, scheduled_start_at, scheduled_end_at")
      .eq("user_id", userId)
      .neq("status", "archived")
      .not("scheduled_start_at", "is", null)
      .not("scheduled_end_at", "is", null)
      .lt("scheduled_start_at", endsAtIso)
      .gt("scheduled_end_at", startsAtIso),
  ]);

  const blocks: ScheduleBlock[] = [
    ...(eventsRes.data ?? []).map((ev) => ({
      id: ev.id,
      title: ev.title,
      source: "event" as const,
      startsAt: new Date(ev.starts_at),
      endsAt: new Date(ev.ends_at),
    })),
    ...(tasksRes.data ?? [])
      .filter((t) => t.scheduled_start_at && t.scheduled_end_at)
      .map((t) => ({
        id: t.id,
        title: t.title,
        source: "task" as const,
        startsAt: new Date(t.scheduled_start_at!),
        endsAt: new Date(t.scheduled_end_at!),
      })),
  ];

  return detectScheduleConflicts(
    { id: excludeEventId, startsAt: new Date(startsAtIso), endsAt: new Date(endsAtIso) },
    blocks,
  );
}

export async function createCalendarEvent(
  input: CreateCalendarEventInput,
): Promise<ActionResult<{ id: string }>> {
  const parsed = createCalendarEventSchema.safeParse(input);
  if (!parsed.success) return mapZodError(parsed.error, "Invalid event details");

  const supabase = await createServerSupabaseClient();
  if (!supabase) return fail("INTERNAL_ERROR", "Supabase is not configured.");
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return fail("UNAUTHORIZED", "Authentication required.");

  if (!parsed.data.isAllDay && !parsed.data.ignoreConflicts) {
    const conflicts = await checkCalendarOverlaps(
      supabase,
      user.id,
      parsed.data.startsAt,
      parsed.data.endsAt,
    );
    if (conflicts.length > 0) {
      return fail(
        "CONFLICT",
        `Schedule conflict with: ${conflicts.map((c) => c.title).join(", ")}`,
      );
    }
  }

  const { data, error } = await supabase
    .from("calendar_events")
    .insert({
      user_id: user.id,
      title: parsed.data.title,
      description: parsed.data.description,
      location: parsed.data.location,
      category: parsed.data.category,
      color: parsed.data.color,
      starts_at: parsed.data.startsAt,
      ends_at: parsed.data.endsAt,
      is_all_day: parsed.data.isAllDay,
      recurrence_rule: (parsed.data.recurrenceRule as Json | null | undefined) ?? null,
      reminder_minutes_before: parsed.data.reminderMinutesBefore ?? null,
    })
    .select("id")
    .single();

  if (error || !data) return fail("INTERNAL_ERROR", error?.message ?? "Could not create event.");

  revalidatePath("/calendar");
  revalidatePath("/dashboard");
  return ok({ id: data.id });
}

export async function updateCalendarEvent(
  input: UpdateCalendarEventInput,
): Promise<ActionResult<{ id: string }>> {
  const parsed = updateCalendarEventSchema.safeParse(input);
  if (!parsed.success) return mapZodError(parsed.error);

  const supabase = await createServerSupabaseClient();
  if (!supabase) return fail("INTERNAL_ERROR", "Supabase is not configured.");
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return fail("UNAUTHORIZED", "Authentication required.");

  const { data: base } = await supabase
    .from("calendar_events")
    .select("*")
    .eq("id", parsed.data.eventId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!base) return fail("NOT_FOUND", "Calendar event not found.");

  const nextStart = parsed.data.startsAt ?? base.starts_at;
  const nextEnd = parsed.data.endsAt ?? base.ends_at;
  const nextAllDay = parsed.data.isAllDay ?? base.is_all_day;

  if (!nextAllDay && !parsed.data.ignoreConflicts) {
    const conflicts = await checkCalendarOverlaps(supabase, user.id, nextStart, nextEnd, base.id);
    if (conflicts.length > 0) {
      return fail(
        "CONFLICT",
        `Schedule conflict with: ${conflicts.map((c) => c.title).join(", ")}`,
      );
    }
  }

  if (parsed.data.scope === "single" && parsed.data.originalStartAt) {
    const { data: ex, error } = await supabase
      .from("calendar_events")
      .insert({
        user_id: user.id,
        parent_event_id: base.id,
        original_start_at: parsed.data.originalStartAt,
        title: parsed.data.title ?? base.title,
        description: parsed.data.description ?? base.description,
        location: parsed.data.location ?? base.location,
        category: parsed.data.category ?? base.category,
        color: parsed.data.color ?? base.color,
        starts_at: nextStart,
        ends_at: nextEnd,
        is_all_day: nextAllDay,
      })
      .select("id")
      .single();

    if (error || !ex) return fail("INTERNAL_ERROR", error?.message ?? "Could not save occurrence.");
    revalidatePath("/calendar");
    revalidatePath("/dashboard");
    return ok({ id: ex.id });
  }

  const { error } = await supabase
    .from("calendar_events")
    .update({
      ...(parsed.data.title !== undefined ? { title: parsed.data.title } : {}),
      ...(parsed.data.description !== undefined ? { description: parsed.data.description } : {}),
      ...(parsed.data.location !== undefined ? { location: parsed.data.location } : {}),
      ...(parsed.data.category !== undefined ? { category: parsed.data.category } : {}),
      ...(parsed.data.color !== undefined ? { color: parsed.data.color } : {}),
      ...(parsed.data.startsAt !== undefined ? { starts_at: parsed.data.startsAt } : {}),
      ...(parsed.data.endsAt !== undefined ? { ends_at: parsed.data.endsAt } : {}),
      ...(parsed.data.isAllDay !== undefined ? { is_all_day: parsed.data.isAllDay } : {}),
    })
    .eq("id", base.id)
    .eq("user_id", user.id);

  if (error) return fail("INTERNAL_ERROR", error.message);

  revalidatePath("/calendar");
  revalidatePath("/dashboard");
  return ok({ id: base.id });
}

export async function deleteCalendarEvent(
  input: DeleteCalendarEventInput,
): Promise<ActionResult<{ deleted: boolean }>> {
  const parsed = deleteCalendarEventSchema.safeParse(input);
  if (!parsed.success) return mapZodError(parsed.error);

  const supabase = await createServerSupabaseClient();
  if (!supabase) return fail("INTERNAL_ERROR", "Supabase is not configured.");
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return fail("UNAUTHORIZED", "Authentication required.");

  if (parsed.data.scope === "single" && parsed.data.originalStartAt) {
    const { data: base } = await supabase
      .from("calendar_events")
      .select("*")
      .eq("id", parsed.data.eventId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (!base) return fail("NOT_FOUND", "Event not found.");

    const durationMs = Math.max(
      60_000,
      new Date(base.ends_at).getTime() - new Date(base.starts_at).getTime(),
    );
    const origStart = new Date(parsed.data.originalStartAt);

    const { error } = await supabase.from("calendar_events").insert({
      user_id: user.id,
      parent_event_id: base.id,
      original_start_at: parsed.data.originalStartAt,
      title: base.title,
      starts_at: origStart.toISOString(),
      ends_at: new Date(origStart.getTime() + durationMs).toISOString(),
      is_cancelled: true,
    });

    if (error) return fail("INTERNAL_ERROR", error.message);
  } else {
    const { error } = await supabase
      .from("calendar_events")
      .delete()
      .eq("id", parsed.data.eventId)
      .eq("user_id", user.id);

    if (error) return fail("INTERNAL_ERROR", error.message);
  }

  revalidatePath("/calendar");
  revalidatePath("/dashboard");
  return ok({ deleted: true });
}
