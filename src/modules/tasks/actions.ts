"use server";

import { revalidatePath } from "next/cache";
import { fail, mapZodError, ok, type ActionResult } from "@/lib/errors";
import {
  computeNextTaskOccurrence,
  detectScheduleConflicts,
  recurrenceRuleSchema,
  type ScheduleBlock,
} from "@/lib/recurrence";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { Json } from "@/lib/supabase/database.types";
import {
  createProjectSchema,
  createSubtaskSchema,
  createTagSchema,
  createTaskSchema,
  manualTimeEntrySchema,
  reorderTaskSchema,
  taskDependencySchema,
  updateProjectSchema,
  updateTaskSchema,
  type CreateProjectInput,
  type CreateTaskInput,
  type ReorderTaskInput,
  type UpdateProjectInput,
  type UpdateTaskInput,
} from "./schema";
import { hasDependencyCycle } from "./service";

async function getAuthenticatedClient() {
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

async function findTimeBlockConflicts(
  supabase: NonNullable<Awaited<ReturnType<typeof createServerSupabaseClient>>>,
  userId: string,
  startsAtIso: string,
  endsAtIso: string,
  excludeTaskId?: string,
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
    {
      id: excludeTaskId,
      startsAt: new Date(startsAtIso),
      endsAt: new Date(endsAtIso),
    },
    blocks,
  );
}

export async function createTask(
  input: CreateTaskInput,
): Promise<ActionResult<{ id: string }>> {
  const parsed = createTaskSchema.safeParse(input);
  if (!parsed.success) return mapZodError(parsed.error, "Invalid task details");

  const auth = await getAuthenticatedClient();
  if (!auth.ok) return auth.error;
  const { supabase, user } = auth;

  if (parsed.data.scheduledStartAt && parsed.data.scheduledEndAt && !parsed.data.ignoreConflicts) {
    const conflicts = await findTimeBlockConflicts(
      supabase,
      user.id,
      parsed.data.scheduledStartAt,
      parsed.data.scheduledEndAt,
    );
    if (conflicts.length > 0) {
      return fail(
        "CONFLICT",
        `Time block overlaps with: ${conflicts.map((c) => c.title).join(", ")}`,
      );
    }
  }

  const { data: lastInCol } = await supabase
    .from("tasks")
    .select("position")
    .eq("user_id", user.id)
    .eq("status", parsed.data.status)
    .order("position", { ascending: false })
    .limit(1)
    .maybeSingle();

  const nextPos = (lastInCol?.position ?? 0) + 1000;

  const { data: created, error } = await supabase
    .from("tasks")
    .insert({
      user_id: user.id,
      title: parsed.data.title,
      description: parsed.data.description,
      status: parsed.data.status,
      priority: parsed.data.priority,
      position: nextPos,
      project_id: parsed.data.projectId ?? null,
      goal_id: parsed.data.goalId ?? null,
      due_at: parsed.data.dueAt ?? null,
      scheduled_start_at: parsed.data.scheduledStartAt ?? null,
      scheduled_end_at: parsed.data.scheduledEndAt ?? null,
      estimated_minutes: parsed.data.estimatedMinutes ?? null,
      recurrence_rule: (parsed.data.recurrenceRule as Json | null | undefined) ?? null,
      completed_at: parsed.data.status === "done" ? new Date().toISOString() : null,
    })
    .select("id")
    .single();

  if (error || !created) {
    return fail("INTERNAL_ERROR", error?.message ?? "Could not create task.");
  }

  if (parsed.data.tagIds && parsed.data.tagIds.length > 0) {
    await supabase.from("task_tags").insert(
      parsed.data.tagIds.map((tagId) => ({
        task_id: created.id,
        tag_id: tagId,
        user_id: user.id,
      })),
    );
  }

  revalidatePath("/tasks");
  revalidatePath("/dashboard");
  revalidatePath("/calendar");
  revalidatePath("/goals");
  return ok({ id: created.id });
}

export async function updateTask(
  input: UpdateTaskInput,
): Promise<ActionResult<{ id: string; spawnedNextId?: string }>> {
  const parsed = updateTaskSchema.safeParse(input);
  if (!parsed.success) return mapZodError(parsed.error, "Invalid task update");

  const auth = await getAuthenticatedClient();
  if (!auth.ok) return auth.error;
  const { supabase, user } = auth;

  const { data: existing } = await supabase
    .from("tasks")
    .select("*")
    .eq("id", parsed.data.id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!existing) return fail("NOT_FOUND", "Task not found.");

  const nextStart =
    parsed.data.scheduledStartAt !== undefined
      ? parsed.data.scheduledStartAt
      : existing.scheduled_start_at;
  const nextEnd =
    parsed.data.scheduledEndAt !== undefined
      ? parsed.data.scheduledEndAt
      : existing.scheduled_end_at;

  if (nextStart && nextEnd && !parsed.data.ignoreConflicts && (parsed.data.scheduledStartAt !== undefined || parsed.data.scheduledEndAt !== undefined)) {
    const conflicts = await findTimeBlockConflicts(supabase, user.id, nextStart, nextEnd, existing.id);
    if (conflicts.length > 0) {
      return fail(
        "CONFLICT",
        `Time block overlaps with: ${conflicts.map((c) => c.title).join(", ")}`,
      );
    }
  }

  const transitioningToDone = parsed.data.status === "done" && existing.status !== "done";
  const completedAt =
    parsed.data.status === undefined
      ? existing.completed_at
      : parsed.data.status === "done"
        ? new Date().toISOString()
        : null;

  const { error } = await supabase
    .from("tasks")
    .update({
      ...(parsed.data.title !== undefined ? { title: parsed.data.title } : {}),
      ...(parsed.data.description !== undefined ? { description: parsed.data.description } : {}),
      ...(parsed.data.status !== undefined ? { status: parsed.data.status } : {}),
      ...(parsed.data.priority !== undefined ? { priority: parsed.data.priority } : {}),
      ...(parsed.data.projectId !== undefined ? { project_id: parsed.data.projectId } : {}),
      ...(parsed.data.goalId !== undefined ? { goal_id: parsed.data.goalId } : {}),
      ...(parsed.data.dueAt !== undefined ? { due_at: parsed.data.dueAt } : {}),
      ...(parsed.data.scheduledStartAt !== undefined
        ? { scheduled_start_at: parsed.data.scheduledStartAt }
        : {}),
      ...(parsed.data.scheduledEndAt !== undefined
        ? { scheduled_end_at: parsed.data.scheduledEndAt }
        : {}),
      ...(parsed.data.estimatedMinutes !== undefined
        ? { estimated_minutes: parsed.data.estimatedMinutes }
        : {}),
      ...(parsed.data.recurrenceRule !== undefined
        ? { recurrence_rule: parsed.data.recurrenceRule as Json | null }
        : {}),
      completed_at: completedAt,
    })
    .eq("id", existing.id)
    .eq("user_id", user.id);

  if (error) return fail("INTERNAL_ERROR", error.message);

  let spawnedNextId: string | undefined;
  const effectiveRule =
    parsed.data.recurrenceRule !== undefined
      ? parsed.data.recurrenceRule
      : existing.recurrence_rule;

  if (transitioningToDone && effectiveRule) {
    const parsedRule = recurrenceRuleSchema.safeParse(effectiveRule);
    if (parsedRule.success) {
      const anchor = existing.due_at ? new Date(existing.due_at) : new Date();
      const nextDue = computeNextTaskOccurrence(anchor, parsedRule.data);
      const untilDate = parsedRule.data.until
        ? new Date(`${parsedRule.data.until}T23:59:59.999Z`)
        : null;

      if (!untilDate || nextDue <= untilDate) {
        const { data: spawned } = await supabase
          .from("tasks")
          .insert({
            user_id: user.id,
            project_id: existing.project_id,
            goal_id: existing.goal_id,
            title: existing.title,
            description: existing.description,
            status: "todo",
            priority: existing.priority,
            position: existing.position + 1000,
            due_at: nextDue.toISOString(),
            estimated_minutes: existing.estimated_minutes,
            recurrence_rule: parsedRule.data as Json,
            parent_recurring_task_id: existing.id,
          })
          .select("id")
          .single();

        spawnedNextId = spawned?.id;
      }
    }
  }

  revalidatePath("/tasks");
  revalidatePath("/dashboard");
  revalidatePath("/calendar");
  revalidatePath("/goals");
  return ok({ id: existing.id, spawnedNextId });
}

export async function reorderTask(
  input: ReorderTaskInput,
): Promise<ActionResult<{ id: string }>> {
  const parsed = reorderTaskSchema.safeParse(input);
  if (!parsed.success) return mapZodError(parsed.error);

  const auth = await getAuthenticatedClient();
  if (!auth.ok) return auth.error;
  const { supabase, user } = auth;

  const { error } = await supabase
    .from("tasks")
    .update({
      status: parsed.data.status,
      position: parsed.data.position,
      completed_at: parsed.data.status === "done" ? new Date().toISOString() : null,
    })
    .eq("id", parsed.data.id)
    .eq("user_id", user.id);

  if (error) return fail("INTERNAL_ERROR", error.message);

  revalidatePath("/tasks");
  revalidatePath("/dashboard");
  revalidatePath("/goals");
  return ok({ id: parsed.data.id });
}

export async function deleteTask(taskId: string): Promise<ActionResult<{ deleted: boolean }>> {
  const auth = await getAuthenticatedClient();
  if (!auth.ok) return auth.error;
  const { supabase, user } = auth;

  const { error } = await supabase
    .from("tasks")
    .delete()
    .eq("id", taskId)
    .eq("user_id", user.id);

  if (error) return fail("INTERNAL_ERROR", error.message);

  revalidatePath("/tasks");
  revalidatePath("/dashboard");
  revalidatePath("/calendar");
  revalidatePath("/goals");
  return ok({ deleted: true });
}

export async function createSubtask(input: {
  taskId: string;
  title: string;
}): Promise<ActionResult<{ id: string }>> {
  const parsed = createSubtaskSchema.safeParse(input);
  if (!parsed.success) return mapZodError(parsed.error);

  const auth = await getAuthenticatedClient();
  if (!auth.ok) return auth.error;
  const { supabase, user } = auth;

  const { data, error } = await supabase
    .from("task_subtasks")
    .insert({
      user_id: user.id,
      task_id: parsed.data.taskId,
      title: parsed.data.title,
    })
    .select("id")
    .single();

  if (error || !data) return fail("INTERNAL_ERROR", error?.message ?? "Could not add subtask.");

  revalidatePath("/tasks");
  return ok({ id: data.id });
}

export async function toggleSubtask(
  subtaskId: string,
  isCompleted: boolean,
): Promise<ActionResult<{ updated: boolean }>> {
  const auth = await getAuthenticatedClient();
  if (!auth.ok) return auth.error;
  const { supabase, user } = auth;

  const { error } = await supabase
    .from("task_subtasks")
    .update({ is_completed: isCompleted })
    .eq("id", subtaskId)
    .eq("user_id", user.id);

  if (error) return fail("INTERNAL_ERROR", error.message);

  revalidatePath("/tasks");
  return ok({ updated: true });
}

export async function deleteSubtask(subtaskId: string): Promise<ActionResult<{ deleted: boolean }>> {
  const auth = await getAuthenticatedClient();
  if (!auth.ok) return auth.error;
  const { supabase, user } = auth;

  const { error } = await supabase
    .from("task_subtasks")
    .delete()
    .eq("id", subtaskId)
    .eq("user_id", user.id);

  if (error) return fail("INTERNAL_ERROR", error.message);

  revalidatePath("/tasks");
  return ok({ deleted: true });
}

export async function createProject(
  input: CreateProjectInput,
): Promise<ActionResult<{ id: string }>> {
  const parsed = createProjectSchema.safeParse(input);
  if (!parsed.success) return mapZodError(parsed.error);

  const auth = await getAuthenticatedClient();
  if (!auth.ok) return auth.error;
  const { supabase, user } = auth;

  const { data, error } = await supabase
    .from("projects")
    .insert({
      user_id: user.id,
      name: parsed.data.name,
      description: parsed.data.description,
      color: parsed.data.color,
      due_date: parsed.data.dueDate ?? null,
    })
    .select("id")
    .single();

  if (error || !data) return fail("INTERNAL_ERROR", error?.message ?? "Could not create project.");

  revalidatePath("/tasks");
  return ok({ id: data.id });
}

export async function updateProject(
  input: UpdateProjectInput,
): Promise<ActionResult<{ id: string }>> {
  const parsed = updateProjectSchema.safeParse(input);
  if (!parsed.success) return mapZodError(parsed.error);

  const auth = await getAuthenticatedClient();
  if (!auth.ok) return auth.error;
  const { supabase, user } = auth;

  const { error } = await supabase
    .from("projects")
    .update({
      ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
      ...(parsed.data.description !== undefined ? { description: parsed.data.description } : {}),
      ...(parsed.data.color !== undefined ? { color: parsed.data.color } : {}),
      ...(parsed.data.status !== undefined ? { status: parsed.data.status } : {}),
      ...(parsed.data.dueDate !== undefined ? { due_date: parsed.data.dueDate } : {}),
    })
    .eq("id", parsed.data.id)
    .eq("user_id", user.id);

  if (error) return fail("INTERNAL_ERROR", error.message);

  revalidatePath("/tasks");
  return ok({ id: parsed.data.id });
}

export async function deleteProject(projectId: string): Promise<ActionResult<{ deleted: boolean }>> {
  const auth = await getAuthenticatedClient();
  if (!auth.ok) return auth.error;
  const { supabase, user } = auth;

  const { error } = await supabase
    .from("projects")
    .delete()
    .eq("id", projectId)
    .eq("user_id", user.id);

  if (error) return fail("INTERNAL_ERROR", error.message);

  revalidatePath("/tasks");
  return ok({ deleted: true });
}

export async function createTag(input: {
  name: string;
  color?: string;
}): Promise<ActionResult<{ id: string }>> {
  const parsed = createTagSchema.safeParse(input);
  if (!parsed.success) return mapZodError(parsed.error);

  const auth = await getAuthenticatedClient();
  if (!auth.ok) return auth.error;
  const { supabase, user } = auth;

  const { data, error } = await supabase
    .from("tags")
    .insert({
      user_id: user.id,
      name: parsed.data.name,
      color: parsed.data.color,
    })
    .select("id")
    .single();

  if (error || !data) return fail("CONFLICT", "Tag already exists or could not be created.");

  revalidatePath("/tasks");
  return ok({ id: data.id });
}

export async function toggleTaskTag(
  taskId: string,
  tagId: string,
  attached: boolean,
): Promise<ActionResult<{ updated: boolean }>> {
  const auth = await getAuthenticatedClient();
  if (!auth.ok) return auth.error;
  const { supabase, user } = auth;

  if (attached) {
    const { error } = await supabase.from("task_tags").insert({
      task_id: taskId,
      tag_id: tagId,
      user_id: user.id,
    });
    if (error) return fail("INTERNAL_ERROR", error.message);
  } else {
    const { error } = await supabase
      .from("task_tags")
      .delete()
      .eq("task_id", taskId)
      .eq("tag_id", tagId)
      .eq("user_id", user.id);
    if (error) return fail("INTERNAL_ERROR", error.message);
  }

  revalidatePath("/tasks");
  return ok({ updated: true });
}

export async function addTaskDependency(input: {
  taskId: string;
  dependsOnTaskId: string;
}): Promise<ActionResult<{ added: boolean }>> {
  const parsed = taskDependencySchema.safeParse(input);
  if (!parsed.success) return mapZodError(parsed.error);

  const auth = await getAuthenticatedClient();
  if (!auth.ok) return auth.error;
  const { supabase, user } = auth;

  const { data: edges } = await supabase
    .from("task_dependencies")
    .select("task_id, depends_on_task_id")
    .eq("user_id", user.id);

  if (hasDependencyCycle(edges ?? [], parsed.data.taskId, parsed.data.dependsOnTaskId)) {
    return fail("CONFLICT", "Adding this dependency would create a circular cycle.");
  }

  const { error } = await supabase.from("task_dependencies").insert({
    user_id: user.id,
    task_id: parsed.data.taskId,
    depends_on_task_id: parsed.data.dependsOnTaskId,
  });

  if (error) return fail("CONFLICT", "Dependency already exists or invalid task.");

  revalidatePath("/tasks");
  return ok({ added: true });
}

export async function removeTaskDependency(
  taskId: string,
  dependsOnTaskId: string,
): Promise<ActionResult<{ removed: boolean }>> {
  const auth = await getAuthenticatedClient();
  if (!auth.ok) return auth.error;
  const { supabase, user } = auth;

  const { error } = await supabase
    .from("task_dependencies")
    .delete()
    .eq("user_id", user.id)
    .eq("task_id", taskId)
    .eq("depends_on_task_id", dependsOnTaskId);

  if (error) return fail("INTERNAL_ERROR", error.message);

  revalidatePath("/tasks");
  return ok({ removed: true });
}

export async function startTimer(
  taskId: string,
  stopExisting = false,
): Promise<ActionResult<{ id: string; startedAt: string }>> {
  const auth = await getAuthenticatedClient();
  if (!auth.ok) return auth.error;
  const { supabase, user } = auth;

  const { data: active } = await supabase
    .from("time_entries")
    .select("id, task_id, started_at")
    .eq("user_id", user.id)
    .is("ended_at", null)
    .maybeSingle();

  if (active) {
    if (!stopExisting) {
      return fail("CONFLICT", "A focus timer is already running. Stop it first to switch tasks.");
    }
    const nowIso = new Date().toISOString();
    const elapsed = Math.max(
      0,
      Math.floor((Date.now() - new Date(active.started_at).getTime()) / 1000),
    );
    await supabase
      .from("time_entries")
      .update({ ended_at: nowIso, duration_seconds: elapsed })
      .eq("id", active.id)
      .eq("user_id", user.id);
  }

  const startedAt = new Date().toISOString();
  const { data: created, error } = await supabase
    .from("time_entries")
    .insert({
      user_id: user.id,
      task_id: taskId,
      started_at: startedAt,
    })
    .select("id, started_at")
    .single();

  if (error || !created) {
    return fail("CONFLICT", "Could not start focus timer.");
  }

  revalidatePath("/", "layout");
  revalidatePath("/tasks");
  return ok({ id: created.id, startedAt: created.started_at });
}

export async function stopTimer(
  timeEntryId: string,
  notes = "",
): Promise<ActionResult<{ durationSeconds: number }>> {
  const auth = await getAuthenticatedClient();
  if (!auth.ok) return auth.error;
  const { supabase, user } = auth;

  const { data: active } = await supabase
    .from("time_entries")
    .select("id, started_at")
    .eq("id", timeEntryId)
    .eq("user_id", user.id)
    .is("ended_at", null)
    .maybeSingle();

  if (!active) return fail("NOT_FOUND", "Active timer not found.");

  const endedAt = new Date().toISOString();
  const durationSeconds = Math.max(
    0,
    Math.floor((Date.now() - new Date(active.started_at).getTime()) / 1000),
  );

  const { error } = await supabase
    .from("time_entries")
    .update({
      ended_at: endedAt,
      duration_seconds: durationSeconds,
      notes,
    })
    .eq("id", active.id)
    .eq("user_id", user.id);

  if (error) return fail("INTERNAL_ERROR", error.message);

  revalidatePath("/", "layout");
  revalidatePath("/tasks");
  revalidatePath("/reports");
  return ok({ durationSeconds });
}

export async function logManualTimeEntry(input: {
  taskId: string;
  startedAt: string;
  endedAt: string;
  notes?: string;
}): Promise<ActionResult<{ id: string }>> {
  const parsed = manualTimeEntrySchema.safeParse(input);
  if (!parsed.success) return mapZodError(parsed.error);

  const auth = await getAuthenticatedClient();
  if (!auth.ok) return auth.error;
  const { supabase, user } = auth;

  const durationSeconds = Math.max(
    0,
    Math.floor(
      (new Date(parsed.data.endedAt).getTime() - new Date(parsed.data.startedAt).getTime()) / 1000,
    ),
  );

  const { data, error } = await supabase
    .from("time_entries")
    .insert({
      user_id: user.id,
      task_id: parsed.data.taskId,
      started_at: parsed.data.startedAt,
      ended_at: parsed.data.endedAt,
      duration_seconds: durationSeconds,
      notes: parsed.data.notes,
    })
    .select("id")
    .single();

  if (error || !data) return fail("INTERNAL_ERROR", error?.message ?? "Could not log time.");

  revalidatePath("/tasks");
  revalidatePath("/reports");
  return ok({ id: data.id });
}
