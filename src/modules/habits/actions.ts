"use server";

import { revalidatePath } from "next/cache";
import { fail, mapZodError, ok, type ActionResult } from "@/lib/errors";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  createHabitSchema,
  createRoutineSchema,
  logHabitSchema,
  type CreateHabitInput,
  type CreateRoutineInput,
  type LogHabitInput,
} from "./schema";

async function getAuth() {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { ok: false as const, error: fail("INTERNAL_ERROR", "Supabase is not configured.") };
  }
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { ok: false as const, error: fail("UNAUTHORIZED", "Authentication required.") };
  }
  return { ok: true as const, supabase, user };
}

export async function createRoutineAction(
  input: CreateRoutineInput,
): Promise<ActionResult<{ id: string }>> {
  const parsed = createRoutineSchema.safeParse(input);
  if (!parsed.success) return mapZodError(parsed.error);

  const auth = await getAuth();
  if (!auth.ok) return auth.error;
  const { supabase, user } = auth;

  const { data, error } = await supabase
    .from("routines")
    .insert({
      user_id: user.id,
      name: parsed.data.name,
      time_of_day: parsed.data.timeOfDay,
      description: parsed.data.description,
    })
    .select("id")
    .single();

  if (error || !data) return fail("INTERNAL_ERROR", error?.message ?? "Could not create routine.");

  revalidatePath("/habits");
  return ok({ id: data.id });
}

export async function createHabitAction(
  input: CreateHabitInput,
): Promise<ActionResult<{ id: string }>> {
  const parsed = createHabitSchema.safeParse(input);
  if (!parsed.success) return mapZodError(parsed.error);

  const auth = await getAuth();
  if (!auth.ok) return auth.error;
  const { supabase, user } = auth;

  const { data, error } = await supabase
    .from("habits")
    .insert({
      user_id: user.id,
      name: parsed.data.name,
      category: parsed.data.category,
      frequency_type: parsed.data.frequencyType,
      target_per_period: parsed.data.targetPerPeriod,
      scheduled_days: parsed.data.scheduledDays,
      grace_days_per_week: parsed.data.graceDaysPerWeek,
      routine_id: parsed.data.routineId ?? null,
      goal_id: parsed.data.goalId ?? null,
      reminder_time: parsed.data.reminderTime ?? null,
    })
    .select("id")
    .single();

  if (error || !data) return fail("INTERNAL_ERROR", error?.message ?? "Could not create habit.");

  revalidatePath("/habits");
  revalidatePath("/dashboard");
  revalidatePath("/calendar");
  return ok({ id: data.id });
}

export async function logHabitCheckIn(
  input: LogHabitInput,
): Promise<ActionResult<{ logged: boolean }>> {
  const parsed = logHabitSchema.safeParse(input);
  if (!parsed.success) return mapZodError(parsed.error);

  const auth = await getAuth();
  if (!auth.ok) return auth.error;
  const { supabase, user } = auth;

  const { error } = await supabase.from("habit_logs").upsert(
    {
      user_id: user.id,
      habit_id: parsed.data.habitId,
      log_date: parsed.data.logDate,
      status: parsed.data.status,
      completed_count: parsed.data.status === "skipped_grace" ? 0 : 1,
      note: parsed.data.note,
    },
    { onConflict: "habit_id,log_date" },
  );

  if (error) return fail("INTERNAL_ERROR", error.message);

  revalidatePath("/habits");
  revalidatePath("/dashboard");
  revalidatePath("/reports");
  return ok({ logged: true });
}

export async function clearHabitCheckIn(
  habitId: string,
  logDate: string,
): Promise<ActionResult<{ cleared: boolean }>> {
  const auth = await getAuth();
  if (!auth.ok) return auth.error;
  const { supabase, user } = auth;

  const { error } = await supabase
    .from("habit_logs")
    .delete()
    .eq("user_id", user.id)
    .eq("habit_id", habitId)
    .eq("log_date", logDate);

  if (error) return fail("INTERNAL_ERROR", error.message);

  revalidatePath("/habits");
  revalidatePath("/dashboard");
  return ok({ cleared: true });
}

export async function archiveHabitAction(
  habitId: string,
): Promise<ActionResult<{ archived: boolean }>> {
  const auth = await getAuth();
  if (!auth.ok) return auth.error;
  const { supabase, user } = auth;

  const { error } = await supabase
    .from("habits")
    .update({ is_archived: true })
    .eq("id", habitId)
    .eq("user_id", user.id);

  if (error) return fail("INTERNAL_ERROR", error.message);

  revalidatePath("/habits");
  revalidatePath("/dashboard");
  return ok({ archived: true });
}
