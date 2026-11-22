import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

export type TaskRow = Database["public"]["Tables"]["tasks"]["Row"];
export type SubtaskRow = Database["public"]["Tables"]["task_subtasks"]["Row"];
export type ProjectRow = Database["public"]["Tables"]["projects"]["Row"];
export type TagRow = Database["public"]["Tables"]["tags"]["Row"];
export type DependencyRow = Database["public"]["Tables"]["task_dependencies"]["Row"];
export type TimeEntryRow = Database["public"]["Tables"]["time_entries"]["Row"];

export type ActiveTimerInfo = {
  id: string;
  taskId: string;
  taskTitle: string;
  startedAt: string;
};

export type TaskWithRelations = TaskRow & {
  subtasks: SubtaskRow[];
  tagIds: string[];
  dependsOnIds: string[];
  trackedSeconds: number;
};

export type TasksWorkspaceData = {
  tasks: TaskWithRelations[];
  projects: ProjectRow[];
  tags: TagRow[];
  goals: Array<{ id: string; title: string }>;
  activeTimer: ActiveTimerInfo | null;
};

export async function getActiveTimeEntry(
  supabase: SupabaseClient<Database>,
  userId: string,
): Promise<ActiveTimerInfo | null> {
  const { data: entry } = await supabase
    .from("time_entries")
    .select("id, task_id, started_at")
    .eq("user_id", userId)
    .is("ended_at", null)
    .maybeSingle();

  if (!entry) return null;

  const { data: task } = await supabase
    .from("tasks")
    .select("title")
    .eq("id", entry.task_id)
    .eq("user_id", userId)
    .maybeSingle();

  return {
    id: entry.id,
    taskId: entry.task_id,
    taskTitle: task?.title ?? "Focused task",
    startedAt: entry.started_at,
  };
}

export async function getTasksWorkspaceData(
  supabase: SupabaseClient<Database>,
  userId: string,
): Promise<TasksWorkspaceData> {
  const [tasksRes, subtasksRes, projectsRes, tagsRes, taskTagsRes, depsRes, timeRes, goalsRes] =
    await Promise.all([
      supabase
        .from("tasks")
        .select("*")
        .eq("user_id", userId)
        .neq("status", "archived")
        .order("position", { ascending: true })
        .order("created_at", { ascending: false }),
      supabase
        .from("task_subtasks")
        .select("*")
        .eq("user_id", userId)
        .order("position", { ascending: true }),
      supabase
        .from("projects")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false }),
      supabase.from("tags").select("*").eq("user_id", userId).order("name", { ascending: true }),
      supabase.from("task_tags").select("task_id, tag_id").eq("user_id", userId),
      supabase.from("task_dependencies").select("*").eq("user_id", userId),
      supabase.from("time_entries").select("*").eq("user_id", userId),
      supabase
        .from("goals")
        .select("id, title")
        .eq("user_id", userId)
        .eq("status", "active")
        .order("created_at", { ascending: false }),
    ]);

  const rawTasks = tasksRes.data ?? [];
  const subtasksByTask = new Map<string, SubtaskRow[]>();
  for (const sub of subtasksRes.data ?? []) {
    const arr = subtasksByTask.get(sub.task_id) ?? [];
    arr.push(sub);
    subtasksByTask.set(sub.task_id, arr);
  }

  const tagsByTask = new Map<string, string[]>();
  for (const tt of taskTagsRes.data ?? []) {
    const arr = tagsByTask.get(tt.task_id) ?? [];
    arr.push(tt.tag_id);
    tagsByTask.set(tt.task_id, arr);
  }

  const depsByTask = new Map<string, string[]>();
  for (const dep of depsRes.data ?? []) {
    const arr = depsByTask.get(dep.task_id) ?? [];
    arr.push(dep.depends_on_task_id);
    depsByTask.set(dep.task_id, arr);
  }

  const secondsByTask = new Map<string, number>();
  let activeTimer: ActiveTimerInfo | null = null;
  const taskTitleById = new Map(rawTasks.map((t) => [t.id, t.title]));

  for (const te of timeRes.data ?? []) {
    if (te.ended_at === null) {
      activeTimer = {
        id: te.id,
        taskId: te.task_id,
        taskTitle: taskTitleById.get(te.task_id) ?? "Focused task",
        startedAt: te.started_at,
      };
    } else if (te.duration_seconds) {
      secondsByTask.set(te.task_id, (secondsByTask.get(te.task_id) ?? 0) + te.duration_seconds);
    }
  }

  const tasks: TaskWithRelations[] = rawTasks.map((task) => ({
    ...task,
    subtasks: subtasksByTask.get(task.id) ?? [],
    tagIds: tagsByTask.get(task.id) ?? [],
    dependsOnIds: depsByTask.get(task.id) ?? [],
    trackedSeconds: secondsByTask.get(task.id) ?? 0,
  }));

  return {
    tasks,
    projects: projectsRes.data ?? [],
    tags: tagsRes.data ?? [],
    goals: goalsRes.data ?? [],
    activeTimer,
  };
}
