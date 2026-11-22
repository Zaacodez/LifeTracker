"use server";

import { revalidatePath } from "next/cache";
import { fail, mapZodError, ok, type ActionResult } from "@/lib/errors";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  createGoalSchema,
  createMilestoneSchema,
  updateGoalSchema,
  type CreateGoalInput,
  type CreateMilestoneInput,
  type UpdateGoalInput,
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

export async function createGoalAction(
  input: CreateGoalInput,
): Promise<ActionResult<{ id: string }>> {
  const parsed = createGoalSchema.safeParse(input);
  if (!parsed.success) return mapZodError(parsed.error);

  const auth = await getAuth();
  if (!auth.ok) return auth.error;
  const { supabase, user } = auth;

  const { data, error } = await supabase
    .from("goals")
    .insert({
      user_id: user.id,
      title: parsed.data.title,
      description: parsed.data.description,
      notes: parsed.data.notes,
      horizon: parsed.data.horizon,
      category: parsed.data.category,
      progress_mode: parsed.data.progressMode,
      manual_progress: parsed.data.manualProgress,
      target_date: parsed.data.targetDate ?? null,
    })
    .select("id")
    .single();

  if (error || !data) return fail("INTERNAL_ERROR", error?.message ?? "Could not create goal.");

  revalidatePath("/goals");
  revalidatePath("/dashboard");
  revalidatePath("/calendar");
  return ok({ id: data.id });
}

export async function updateGoalAction(
  input: UpdateGoalInput,
): Promise<ActionResult<{ id: string }>> {
  const parsed = updateGoalSchema.safeParse(input);
  if (!parsed.success) return mapZodError(parsed.error);

  const auth = await getAuth();
  if (!auth.ok) return auth.error;
  const { supabase, user } = auth;

  const { error } = await supabase
    .from("goals")
    .update({
      ...(parsed.data.title !== undefined ? { title: parsed.data.title } : {}),
      ...(parsed.data.notes !== undefined ? { notes: parsed.data.notes } : {}),
      ...(parsed.data.status !== undefined
        ? {
            status: parsed.data.status,
            completed_at: parsed.data.status === "completed" ? new Date().toISOString() : null,
          }
        : {}),
      ...(parsed.data.progressMode !== undefined
        ? { progress_mode: parsed.data.progressMode }
        : {}),
      ...(parsed.data.manualProgress !== undefined
        ? { manual_progress: parsed.data.manualProgress }
        : {}),
      ...(parsed.data.targetDate !== undefined ? { target_date: parsed.data.targetDate } : {}),
    })
    .eq("id", parsed.data.id)
    .eq("user_id", user.id);

  if (error) return fail("INTERNAL_ERROR", error.message);

  revalidatePath("/goals");
  revalidatePath("/dashboard");
  revalidatePath("/reports");
  return ok({ id: parsed.data.id });
}

export async function deleteGoalAction(goalId: string): Promise<ActionResult<{ deleted: boolean }>> {
  const auth = await getAuth();
  if (!auth.ok) return auth.error;
  const { supabase, user } = auth;

  const { error } = await supabase.from("goals").delete().eq("id", goalId).eq("user_id", user.id);
  if (error) return fail("INTERNAL_ERROR", error.message);

  revalidatePath("/goals");
  revalidatePath("/dashboard");
  revalidatePath("/tasks");
  return ok({ deleted: true });
}

export async function createMilestoneAction(
  input: CreateMilestoneInput,
): Promise<ActionResult<{ id: string }>> {
  const parsed = createMilestoneSchema.safeParse(input);
  if (!parsed.success) return mapZodError(parsed.error);

  const auth = await getAuth();
  if (!auth.ok) return auth.error;
  const { supabase, user } = auth;

  const { data, error } = await supabase
    .from("goal_milestones")
    .insert({
      user_id: user.id,
      goal_id: parsed.data.goalId,
      title: parsed.data.title,
      due_date: parsed.data.dueDate ?? null,
    })
    .select("id")
    .single();

  if (error || !data) return fail("INTERNAL_ERROR", error?.message ?? "Could not add milestone.");

  revalidatePath("/goals");
  revalidatePath("/dashboard");
  revalidatePath("/calendar");
  return ok({ id: data.id });
}

export async function toggleMilestoneAction(
  milestoneId: string,
  isCompleted: boolean,
): Promise<ActionResult<{ updated: boolean }>> {
  const auth = await getAuth();
  if (!auth.ok) return auth.error;
  const { supabase, user } = auth;

  const { error } = await supabase
    .from("goal_milestones")
    .update({
      is_completed: isCompleted,
      completed_at: isCompleted ? new Date().toISOString() : null,
    })
    .eq("id", milestoneId)
    .eq("user_id", user.id);

  if (error) return fail("INTERNAL_ERROR", error.message);

  revalidatePath("/goals");
  revalidatePath("/dashboard");
  revalidatePath("/reports");
  return ok({ updated: true });
}

export async function deleteMilestoneAction(
  milestoneId: string,
): Promise<ActionResult<{ deleted: boolean }>> {
  const auth = await getAuth();
  if (!auth.ok) return auth.error;
  const { supabase, user } = auth;

  const { error } = await supabase
    .from("goal_milestones")
    .delete()
    .eq("id", milestoneId)
    .eq("user_id", user.id);

  if (error) return fail("INTERNAL_ERROR", error.message);

  revalidatePath("/goals");
  revalidatePath("/dashboard");
  return ok({ deleted: true });
}
