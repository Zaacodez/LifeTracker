"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  DndContext,
  PointerSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  AlertTriangle,
  Calendar as CalendarIcon,
  Check,
  CheckCircle2,
  Circle,
  Clock,
  FolderPlus,
  GripVertical,
  LayoutGrid,
  Link2,
  List as ListIcon,
  Play,
  Plus,
  Repeat,
  Search,
  Square,
  Target,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/shared/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import {
  addTaskDependency,
  createProject,
  createSubtask,
  createTag,
  createTask,
  deleteProject,
  deleteSubtask,
  deleteTask,
  removeTaskDependency,
  reorderTask,
  startTimer,
  stopTimer,
  toggleSubtask,
  toggleTaskTag,
  updateTask,
} from "@/modules/tasks/actions";
import type { TaskWithRelations, TasksWorkspaceData } from "@/modules/tasks/queries";
import { computeFractionalPosition, formatDurationSeconds } from "@/modules/tasks/service";

type KanbanStatus = "todo" | "in_progress" | "blocked" | "done";

const COLUMNS: Array<{ id: KanbanStatus; label: string }> = [
  { id: "todo", label: "To Do" },
  { id: "in_progress", label: "In Progress" },
  { id: "blocked", label: "Blocked" },
  { id: "done", label: "Done" },
];

const PRIORITY_STYLES: Record<TaskWithRelations["priority"], { label: string; dot: string; variant: "default" | "warning" | "danger" | "brand" }> = {
  low: { label: "Low", dot: "bg-slate-400", variant: "default" },
  medium: { label: "Medium", dot: "bg-brand", variant: "brand" },
  high: { label: "High", dot: "bg-warning", variant: "warning" },
  urgent: { label: "Urgent", dot: "bg-danger", variant: "danger" },
};

function KanbanColumn({
  id,
  label,
  count,
  children,
}: {
  id: KanbanStatus;
  label: string;
  count: number;
  children: React.ReactNode;
}) {
  const { setNodeRef, isOver } = useDroppable({ id });

  return (
    <div
      ref={setNodeRef}
      className={cn(
        "flex min-h-[380px] flex-col rounded-lg border border-border-hairline bg-subtle/40 p-3 transition-colors",
        isOver && "border-brand bg-brand-subtle/30",
      )}
    >
      <div className="mb-3 flex items-center justify-between px-0.5">
        <span className="text-xs font-semibold uppercase tracking-wide text-ink-secondary">
          {label}
        </span>
        <span className="rounded-full bg-surface border border-border-hairline px-2 py-0.5 font-mono text-[11px] font-medium text-ink-secondary tabular-nums">
          {count}
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-2.5">{children}</div>
    </div>
  );
}

function SortableTaskCard({
  task,
  projectName,
  goalTitle,
  isTimerActive,
  isBlockedByIncomplete,
  onSelect,
  onToggleDone,
  onStartTimer,
}: {
  task: TaskWithRelations;
  projectName?: string;
  goalTitle?: string;
  isTimerActive: boolean;
  isBlockedByIncomplete: boolean;
  onSelect: () => void;
  onToggleDone: () => void;
  onStartTimer: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: task.id,
    data: { status: task.status },
  });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const completedSubtasks = task.subtasks.filter((s) => s.is_completed).length;
  const pStyle = PRIORITY_STYLES[task.priority];

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        "group rounded-lg border border-border-hairline bg-surface p-3 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-colors hover:border-slate-300 dark:hover:border-slate-600",
        isDragging && "opacity-60 shadow-md ring-1 ring-brand",
      )}
    >
      <div className="flex items-start gap-2">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleDone();
          }}
          aria-label={`Mark ${task.title} ${task.status === "done" ? "incomplete" : "complete"}`}
          className="mt-0.5 text-ink-muted hover:text-brand transition-colors cursor-pointer"
        >
          {task.status === "done" ? (
            <CheckCircle2 className="h-4 w-4 text-positive" />
          ) : (
            <Circle className="h-4 w-4" />
          )}
        </button>

        <button
          type="button"
          onClick={onSelect}
          className="min-w-0 flex-1 text-left cursor-pointer"
        >
          <p
            className={cn(
              "text-sm font-medium leading-snug text-ink",
              task.status === "done" && "line-through text-ink-muted",
            )}
          >
            {task.title}
          </p>
        </button>

        <button
          type="button"
          {...attributes}
          {...listeners}
          aria-label="Drag task"
          className="rounded p-0.5 text-ink-muted opacity-40 hover:bg-subtle hover:opacity-100 cursor-grab active:cursor-grabbing"
        >
          <GripVertical className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        <Badge variant={pStyle.variant} className="px-2 py-0 text-[11px]">
          <span className={cn("h-1.5 w-1.5 rounded-full", pStyle.dot)} />
          {pStyle.label}
        </Badge>

        {task.subtasks.length > 0 && (
          <span className="inline-flex items-center gap-1 rounded-md bg-subtle px-1.5 py-0.5 font-mono text-[11px] text-ink-secondary tabular-nums">
            <Check className="h-3 w-3" />
            {completedSubtasks}/{task.subtasks.length}
          </span>
        )}

        {task.recurrence_rule && (
          <span className="inline-flex items-center gap-1 rounded-md bg-subtle px-1.5 py-0.5 text-[11px] text-ink-secondary">
            <Repeat className="h-3 w-3" />
          </span>
        )}

        {isBlockedByIncomplete && (
          <Badge variant="danger" className="px-1.5 py-0 text-[10px]">
            Blocked
          </Badge>
        )}

        {projectName && (
          <span className="truncate max-w-[110px] rounded-md border border-border-hairline px-1.5 py-0.5 text-[11px] text-ink-secondary">
            {projectName}
          </span>
        )}

        {goalTitle && (
          <span className="inline-flex items-center gap-1 truncate max-w-[120px] rounded-md bg-brand-subtle px-1.5 py-0.5 text-[11px] text-brand">
            <Target className="h-3 w-3 shrink-0" />
            <span className="truncate">{goalTitle}</span>
          </span>
        )}
      </div>

      <div className="mt-2.5 flex items-center justify-between text-[11px] text-ink-muted">
        <span className="font-mono tabular-nums">
          {task.due_at ? new Date(task.due_at).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "No due date"}
        </span>
        <div className="flex items-center gap-2">
          {task.trackedSeconds > 0 && (
            <span className="inline-flex items-center gap-1 font-mono tabular-nums">
              <Clock className="h-3 w-3" />
              {Math.round(task.trackedSeconds / 60)}m
            </span>
          )}
          {task.status !== "done" && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onStartTimer();
              }}
              aria-label={`Start focus timer for ${task.title}`}
              className={cn(
                "inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-medium transition-colors cursor-pointer",
                isTimerActive
                  ? "bg-emerald-50 text-positive dark:bg-emerald-950/50"
                  : "hover:bg-subtle hover:text-ink",
              )}
            >
              <Play className="h-3 w-3" />
              <span>{isTimerActive ? "Running" : "Focus"}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function TasksWorkspace({
  initialData,
  initialOpenCreate = false,
}: {
  initialData: TasksWorkspaceData;
  initialOpenCreate?: boolean;
}) {
  const router = useRouter();
  const [tasks, setTasks] = React.useState<TaskWithRelations[]>(initialData.tasks);
  const [view, setView] = React.useState<"kanban" | "list" | "calendar">("kanban");
  const [search, setSearch] = React.useState("");
  const [projectFilter, setProjectFilter] = React.useState<string>("all");
  const [priorityFilter, setPriorityFilter] = React.useState<string>("all");
  const [goalFilter, setGoalFilter] = React.useState<string>("all");

  const [createOpen, setCreateOpen] = React.useState(initialOpenCreate);
  const [projectsOpen, setProjectsOpen] = React.useState(false);
  const [selectedTaskId, setSelectedTaskId] = React.useState<string | null>(null);
  const [isPending, startTransition] = React.useTransition();

  // Create Task state
  const [newTitle, setNewTitle] = React.useState("");
  const [newDesc, setNewDesc] = React.useState("");
  const [newPriority, setNewPriority] = React.useState<TaskWithRelations["priority"]>("medium");
  const [newProjectId, setNewProjectId] = React.useState<string>("none");
  const [newGoalId, setNewGoalId] = React.useState<string>("none");
  const [newDueDate, setNewDueDate] = React.useState("");
  const [newScheduleStart, setNewScheduleStart] = React.useState("");
  const [newScheduleEnd, setNewScheduleEnd] = React.useState("");
  const [newRecurrence, setNewRecurrence] = React.useState<"none" | "daily" | "weekly" | "monthly">("none");
  const [conflictMsg, setConflictMsg] = React.useState<string | null>(null);

  // Create Project state
  const [projName, setProjName] = React.useState("");
  const [projColor, setProjColor] = React.useState("#2563EB");

  // Detail modal helpers
  const [subtaskDraft, setSubtaskDraft] = React.useState("");
  const [tagDraft, setTagDraft] = React.useState("");
  const [depDraft, setDepDraft] = React.useState<string>("none");

  // Active timer ticker
  const [elapsedSec, setElapsedSec] = React.useState(0);
  const activeTimer = initialData.activeTimer;

  React.useEffect(() => {
    setTasks(initialData.tasks);
  }, [initialData.tasks]);

  React.useEffect(() => {
    if (!activeTimer) {
      setElapsedSec(0);
      return;
    }
    const update = () =>
      setElapsedSec(Math.max(0, Math.floor((Date.now() - new Date(activeTimer.startedAt).getTime()) / 1000)));
    update();
    const id = window.setInterval(update, 1000);
    return () => window.clearInterval(id);
  }, [activeTimer]);

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  const projectMap = React.useMemo(
    () => new Map(initialData.projects.map((p) => [p.id, p])),
    [initialData.projects],
  );
  const goalMap = React.useMemo(
    () => new Map(initialData.goals.map((g) => [g.id, g])),
    [initialData.goals],
  );
  const taskMap = React.useMemo(() => new Map(tasks.map((t) => [t.id, t])), [tasks]);

  const filteredTasks = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((task) => {
      if (projectFilter !== "all" && task.project_id !== projectFilter) return false;
      if (priorityFilter !== "all" && task.priority !== priorityFilter) return false;
      if (goalFilter === "linked" && !task.goal_id) return false;
      if (goalFilter !== "all" && goalFilter !== "linked" && task.goal_id !== goalFilter)
        return false;
      if (q && !task.title.toLowerCase().includes(q) && !task.description.toLowerCase().includes(q))
        return false;
      return true;
    });
  }, [tasks, search, projectFilter, priorityFilter, goalFilter]);

  const selectedTask = selectedTaskId ? taskMap.get(selectedTaskId) ?? null : null;

  function isBlocked(task: TaskWithRelations): boolean {
    return task.dependsOnIds.some((depId) => {
      const prereq = taskMap.get(depId);
      return prereq && prereq.status !== "done";
    });
  }

  function handleCreateTask(ignoreConflicts = false) {
    if (!newTitle.trim()) {
      toast.error("Task title is required");
      return;
    }
    startTransition(async () => {
      const res = await createTask({
        title: newTitle,
        description: newDesc,
        status: "todo",
        priority: newPriority,
        projectId: newProjectId === "none" ? null : newProjectId,
        goalId: newGoalId === "none" ? null : newGoalId,
        dueAt: newDueDate ? new Date(`${newDueDate}T17:00:00`).toISOString() : null,
        scheduledStartAt: newScheduleStart ? new Date(newScheduleStart).toISOString() : null,
        scheduledEndAt: newScheduleEnd ? new Date(newScheduleEnd).toISOString() : null,
        recurrenceRule:
          newRecurrence === "none" ? null : { frequency: newRecurrence, interval: 1 },
        ignoreConflicts,
      });

      if (!res.ok) {
        if (res.error.code === "CONFLICT") {
          setConflictMsg(res.error.message);
          return;
        }
        toast.error(res.error.message);
        return;
      }

      setConflictMsg(null);
      setNewTitle("");
      setNewDesc("");
      setNewDueDate("");
      setNewScheduleStart("");
      setNewScheduleEnd("");
      setNewRecurrence("none");
      setCreateOpen(false);
      toast.success("Task created");
      router.refresh();
    });
  }

  function handleToggleDone(task: TaskWithRelations) {
    const nextStatus = task.status === "done" ? "todo" : "done";
    setTasks((prev) =>
      prev.map((t) => (t.id === task.id ? { ...t, status: nextStatus } : t)),
    );
    startTransition(async () => {
      const res = await updateTask({ id: task.id, status: nextStatus });
      if (!res.ok) {
        toast.error(res.error.message);
        setTasks(initialData.tasks);
        return;
      }
      if (res.data.spawnedNextId) {
        toast.success("Recurring task completed — next occurrence created");
      }
      router.refresh();
    });
  }

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over) return;

    const draggedId = String(active.id);
    const overId = String(over.id);
    const draggedTask = taskMap.get(draggedId);
    if (!draggedTask) return;

    const isColumnTarget = COLUMNS.some((c) => c.id === overId);
    const overTask = isColumnTarget ? null : taskMap.get(overId);
    const targetStatus = (
      isColumnTarget ? overId : overTask?.status ?? draggedTask.status
    ) as KanbanStatus;

    const columnTasks = filteredTasks
      .filter((t) => t.status === targetStatus && t.id !== draggedId)
      .sort((a, b) => a.position - b.position);

    let nextPosition: number;
    if (isColumnTarget || !overTask) {
      const last = columnTasks[columnTasks.length - 1];
      nextPosition = computeFractionalPosition(last?.position, undefined);
    } else {
      const idx = columnTasks.findIndex((t) => t.id === overTask.id);
      const prev = idx > 0 ? columnTasks[idx - 1] : undefined;
      nextPosition = computeFractionalPosition(prev?.position, overTask.position);
    }

    setTasks((prev) =>
      prev.map((t) =>
        t.id === draggedId ? { ...t, status: targetStatus, position: nextPosition } : t,
      ),
    );

    startTransition(async () => {
      const res = await reorderTask({
        id: draggedId,
        status: targetStatus,
        position: nextPosition,
      });
      if (!res.ok) {
        toast.error(res.error.message);
        setTasks(initialData.tasks);
        return;
      }
      router.refresh();
    });
  }

  function handleStartFocus(taskId: string) {
    startTransition(async () => {
      let res = await startTimer(taskId, false);
      if (!res.ok && res.error.code === "CONFLICT") {
        const shouldSwitch = window.confirm(
          "Another focus timer is already running. Stop it and switch to this task?",
        );
        if (!shouldSwitch) return;
        res = await startTimer(taskId, true);
      }
      if (!res.ok) {
        toast.error(res.error.message);
        return;
      }
      toast.success("Focus timer started");
      router.refresh();
    });
  }

  function handleStopFocus() {
    if (!activeTimer) return;
    startTransition(async () => {
      const res = await stopTimer(activeTimer.id);
      if (!res.ok) {
        toast.error(res.error.message);
        return;
      }
      toast.success(`Logged ${formatDurationSeconds(res.data.durationSeconds)}`);
      router.refresh();
    });
  }

  // Group dated tasks by YYYY-MM-DD for Calendar View
  const calendarGroups = React.useMemo(() => {
    const map = new Map<string, TaskWithRelations[]>();
    for (const task of filteredTasks) {
      const stamp = task.scheduled_start_at ?? task.due_at;
      const key = stamp ? stamp.slice(0, 10) : "Unscheduled";
      const arr = map.get(key) ?? [];
      arr.push(task);
      map.set(key, arr);
    }
    return [...map.entries()].sort(([a], [b]) =>
      a === "Unscheduled" ? 1 : b === "Unscheduled" ? -1 : a.localeCompare(b),
    );
  }, [filteredTasks]);

  return (
    <div className="space-y-5">
      {/* Header & Active Timer Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-ink">Tasks & Productivity</h2>
          <p className="text-sm text-ink-secondary">
            Manage tasks across Kanban, List, and Calendar views linked directly to projects and
            goals.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {activeTimer && (
            <div className="inline-flex items-center gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs text-positive dark:border-emerald-900 dark:bg-emerald-950/40">
              <span className="h-2 w-2 rounded-full bg-positive animate-pulse" />
              <span className="font-mono font-semibold tabular-nums">
                {formatDurationSeconds(elapsedSec)}
              </span>
              <span className="max-w-[140px] truncate font-medium text-ink">
                {activeTimer.taskTitle}
              </span>
              <button
                type="button"
                disabled={isPending}
                onClick={handleStopFocus}
                aria-label="Stop focus timer"
                className="ml-1 rounded p-0.5 text-danger hover:bg-surface cursor-pointer"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
              </button>
            </div>
          )}

          <Button variant="secondary" size="sm" onClick={() => setProjectsOpen(true)}>
            <FolderPlus className="h-4 w-4" />
            <span>Projects ({initialData.projects.length})</span>
          </Button>
          <Button size="sm" onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" />
            <span>New Task</span>
          </Button>
        </div>
      </div>

      {/* View Switcher & Filters */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="inline-flex items-center rounded-lg border border-border-hairline bg-subtle p-1 w-fit">
          {(
            [
              { id: "kanban", label: "Kanban", icon: LayoutGrid },
              { id: "list", label: "List", icon: ListIcon },
              { id: "calendar", label: "Schedule", icon: CalendarIcon },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setView(tab.id)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                  view === tab.id
                    ? "bg-surface text-ink shadow-xs"
                    : "text-ink-secondary hover:text-ink",
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-48">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-ink-muted" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter tasks…"
              className="pl-8 h-9 text-xs"
            />
          </div>

          <Select value={projectFilter} onValueChange={setProjectFilter}>
            <SelectTrigger className="w-36 h-9 text-xs">
              <SelectValue placeholder="Project" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Projects</SelectItem>
              {initialData.projects.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={priorityFilter} onValueChange={setPriorityFilter}>
            <SelectTrigger className="w-32 h-9 text-xs">
              <SelectValue placeholder="Priority" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Priorities</SelectItem>
              <SelectItem value="urgent">Urgent</SelectItem>
              <SelectItem value="high">High</SelectItem>
              <SelectItem value="medium">Medium</SelectItem>
              <SelectItem value="low">Low</SelectItem>
            </SelectContent>
          </Select>

          <Select value={goalFilter} onValueChange={setGoalFilter}>
            <SelectTrigger className="w-36 h-9 text-xs">
              <SelectValue placeholder="Goal" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Goals</SelectItem>
              <SelectItem value="linked">Goal-Linked Only</SelectItem>
              {initialData.goals.map((g) => (
                <SelectItem key={g.id} value={g.id}>
                  {g.title}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Empty State */}
      {tasks.length === 0 ? (
        <EmptyState
          icon={CheckCircle2}
          title="No tasks yet"
          description="Create your first task, link it to a project or goal, and organize execution across Kanban and Calendar views."
          action={
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" />
              <span>Create First Task</span>
            </Button>
          }
        />
      ) : view === "kanban" ? (
        <DndContext sensors={sensors} collisionDetection={closestCorners} onDragEnd={handleDragEnd}>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {COLUMNS.map((col) => {
              const colTasks = filteredTasks
                .filter((t) => t.status === col.id)
                .sort((a, b) => a.position - b.position);

              return (
                <KanbanColumn key={col.id} id={col.id} label={col.label} count={colTasks.length}>
                  <SortableContext
                    items={colTasks.map((t) => t.id)}
                    strategy={verticalListSortingStrategy}
                  >
                    {colTasks.map((task) => (
                      <SortableTaskCard
                        key={task.id}
                        task={task}
                        projectName={task.project_id ? projectMap.get(task.project_id)?.name : undefined}
                        goalTitle={task.goal_id ? goalMap.get(task.goal_id)?.title : undefined}
                        isTimerActive={activeTimer?.taskId === task.id}
                        isBlockedByIncomplete={isBlocked(task)}
                        onSelect={() => setSelectedTaskId(task.id)}
                        onToggleDone={() => handleToggleDone(task)}
                        onStartTimer={() => handleStartFocus(task.id)}
                      />
                    ))}
                  </SortableContext>
                </KanbanColumn>
              );
            })}
          </div>
        </DndContext>
      ) : view === "list" ? (
        <Card>
          <CardContent className="p-0 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border-hairline bg-subtle/50 text-xs font-medium text-ink-secondary">
                <tr>
                  <th className="px-4 py-2.5">Task</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5">Priority</th>
                  <th className="px-4 py-2.5">Project / Goal</th>
                  <th className="px-4 py-2.5">Due</th>
                  <th className="px-4 py-2.5 text-right">Focus</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-hairline">
                {filteredTasks.map((task) => {
                  const pStyle = PRIORITY_STYLES[task.priority];
                  return (
                    <tr key={task.id} className="hover:bg-subtle/40 transition-colors">
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() => handleToggleDone(task)}
                            className="text-ink-muted hover:text-brand cursor-pointer"
                          >
                            {task.status === "done" ? (
                              <CheckCircle2 className="h-4 w-4 text-positive" />
                            ) : (
                              <Circle className="h-4 w-4" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => setSelectedTaskId(task.id)}
                            className={cn(
                              "font-medium text-left hover:underline cursor-pointer",
                              task.status === "done" && "line-through text-ink-muted",
                            )}
                          >
                            {task.title}
                          </button>
                        </div>
                      </td>
                      <td className="px-4 py-2.5 capitalize text-xs text-ink-secondary">
                        {task.status.replace("_", " ")}
                      </td>
                      <td className="px-4 py-2.5">
                        <Badge variant={pStyle.variant}>{pStyle.label}</Badge>
                      </td>
                      <td className="px-4 py-2.5 text-xs text-ink-secondary">
                        {[
                          task.project_id ? projectMap.get(task.project_id)?.name : null,
                          task.goal_id ? goalMap.get(task.goal_id)?.title : null,
                        ]
                          .filter(Boolean)
                          .join(" · ") || "—"}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-xs text-ink-secondary tabular-nums">
                        {task.due_at ? task.due_at.slice(0, 10) : "—"}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleStartFocus(task.id)}
                          className="h-7 px-2 text-xs"
                        >
                          <Play className="h-3 w-3" />
                          <span>Focus</span>
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {calendarGroups.map(([dateKey, group]) => (
            <Card key={dateKey}>
              <CardContent className="p-4">
                <h3 className="font-mono text-xs font-semibold uppercase tracking-wide text-ink-secondary">
                  {dateKey}
                </h3>
                <ul className="mt-2 divide-y divide-border-hairline">
                  {group.map((task) => (
                    <li key={task.id} className="flex items-center justify-between py-2 text-sm">
                      <button
                        type="button"
                        onClick={() => setSelectedTaskId(task.id)}
                        className="font-medium text-ink hover:underline cursor-pointer"
                      >
                        {task.title}
                      </button>
                      <Badge variant={PRIORITY_STYLES[task.priority].variant}>
                        {PRIORITY_STYLES[task.priority].label}
                      </Badge>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Create Task Dialog */}
      <Dialog
        open={createOpen}
        onOpenChange={(open) => {
          setCreateOpen(open);
          if (!open) setConflictMsg(null);
        }}
      >
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Create Task</DialogTitle>
            <DialogDescription>
              Link tasks to a project or goal, attach recurrence, or time-block on your schedule.
            </DialogDescription>
          </DialogHeader>

          {conflictMsg && (
            <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-200">
              <div className="flex items-center gap-1.5 font-semibold">
                <AlertTriangle className="h-4 w-4 text-warning" />
                <span>Schedule Overlap Detected</span>
              </div>
              <p className="mt-1">{conflictMsg}</p>
              <Button
                size="sm"
                variant="secondary"
                className="mt-2 h-7 text-xs"
                onClick={() => handleCreateTask(true)}
              >
                Schedule Anyway
              </Button>
            </div>
          )}

          <div className="space-y-3.5">
            <div>
              <Label htmlFor="t-title">Title</Label>
              <Input
                id="t-title"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="e.g., Finalize Q4 Launch API review"
                className="mt-1.5"
              />
            </div>

            <div>
              <Label htmlFor="t-desc">Notes</Label>
              <Textarea
                id="t-desc"
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="Optional details or acceptance criteria..."
                className="mt-1.5"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label>Priority</Label>
                <Select
                  value={newPriority}
                  onValueChange={(v) => setNewPriority(v as TaskWithRelations["priority"])}
                >
                  <SelectTrigger className="mt-1.5">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="low">Low</SelectItem>
                    <SelectItem value="medium">Medium</SelectItem>
                    <SelectItem value="high">High</SelectItem>
                    <SelectItem value="urgent">Urgent</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label>Recurrence</Label>
                <Select
                  value={newRecurrence}
                  onValueChange={(v) => setNewRecurrence(v as typeof newRecurrence)}
                >
                  <SelectTrigger className="mt-1.5">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">One-time</SelectItem>
                    <SelectItem value="daily">Daily</SelectItem>
                    <SelectItem value="weekly">Weekly</SelectItem>
                    <SelectItem value="monthly">Monthly</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label>Project</Label>
                <Select value={newProjectId} onValueChange={setNewProjectId}>
                  <SelectTrigger className="mt-1.5">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No project</SelectItem>
                    {initialData.projects.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label>Linked Goal</Label>
                <Select value={newGoalId} onValueChange={setNewGoalId}>
                  <SelectTrigger className="mt-1.5">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No goal link</SelectItem>
                    {initialData.goals.map((g) => (
                      <SelectItem key={g.id} value={g.id}>
                        {g.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div>
              <Label htmlFor="t-due">Due Date (optional)</Label>
              <Input
                id="t-due"
                type="date"
                value={newDueDate}
                onChange={(e) => setNewDueDate(e.target.value)}
                className="mt-1.5"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="t-start">Timeblock Start (optional)</Label>
                <Input
                  id="t-start"
                  type="datetime-local"
                  value={newScheduleStart}
                  onChange={(e) => setNewScheduleStart(e.target.value)}
                  className="mt-1.5"
                />
              </div>
              <div>
                <Label htmlFor="t-end">Timeblock End (optional)</Label>
                <Input
                  id="t-end"
                  type="datetime-local"
                  value={newScheduleEnd}
                  onChange={(e) => setNewScheduleEnd(e.target.value)}
                  className="mt-1.5"
                />
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button disabled={isPending} onClick={() => handleCreateTask(false)}>
              Create Task
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Projects Manager Dialog */}
      <Dialog open={projectsOpen} onOpenChange={setProjectsOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Projects</DialogTitle>
            <DialogDescription>
              Group related tasks into projects. Deleting a project preserves its tasks.
            </DialogDescription>
          </DialogHeader>

          <div className="flex gap-2">
            <Input
              value={projName}
              onChange={(e) => setProjName(e.target.value)}
              placeholder="New project name"
            />
            <Input
              type="color"
              value={projColor}
              onChange={(e) => setProjColor(e.target.value)}
              className="w-12 p-1"
            />
            <Button
              disabled={isPending}
              onClick={() => {
                if (!projName.trim()) return;
                startTransition(async () => {
                  const res = await createProject({
                    name: projName,
                    description: "",
                    color: projColor,
                  });
                  if (!res.ok) {
                    toast.error(res.error.message);
                    return;
                  }
                  setProjName("");
                  toast.success("Project added");
                  router.refresh();
                });
              }}
            >
              Add
            </Button>
          </div>

          <div className="max-h-60 space-y-1.5 overflow-y-auto pt-2">
            {initialData.projects.length === 0 ? (
              <p className="text-xs text-ink-muted py-4 text-center">No projects yet.</p>
            ) : (
              initialData.projects.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between rounded-md border border-border-hairline px-3 py-2 text-sm"
                >
                  <span className="flex items-center gap-2 font-medium">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: p.color }} />
                    {p.name}
                  </span>
                  <button
                    type="button"
                    aria-label={`Delete project ${p.name}`}
                    onClick={() => {
                      startTransition(async () => {
                        const res = await deleteProject(p.id);
                        if (!res.ok) toast.error(res.error.message);
                        else {
                          toast.success("Project deleted");
                          router.refresh();
                        }
                      });
                    }}
                    className="text-ink-muted hover:text-danger cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Task Detail Modal (Subtasks, Tags, Dependencies, Delete) */}
      <Dialog open={Boolean(selectedTask)} onOpenChange={(open) => !open && setSelectedTaskId(null)}>
        {selectedTask && (
          <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{selectedTask.title}</DialogTitle>
              <DialogDescription>
                {selectedTask.description || "Manage subtasks, tags, dependencies, and status."}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4">
              {/* Subtasks */}
              <div>
                <Label>Subtasks ({selectedTask.subtasks.filter((s) => s.is_completed).length}/{selectedTask.subtasks.length})</Label>
                <div className="mt-2 space-y-1.5">
                  {selectedTask.subtasks.map((sub) => (
                    <div
                      key={sub.id}
                      className="flex items-center justify-between rounded-md border border-border-hairline px-2.5 py-1.5 text-xs"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          startTransition(async () => {
                            await toggleSubtask(sub.id, !sub.is_completed);
                            router.refresh();
                          });
                        }}
                        className="flex items-center gap-2 text-left cursor-pointer"
                      >
                        {sub.is_completed ? (
                          <CheckCircle2 className="h-3.5 w-3.5 text-positive" />
                        ) : (
                          <Circle className="h-3.5 w-3.5 text-ink-muted" />
                        )}
                        <span className={sub.is_completed ? "line-through text-ink-muted" : ""}>
                          {sub.title}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          startTransition(async () => {
                            await deleteSubtask(sub.id);
                            router.refresh();
                          });
                        }}
                        className="text-ink-muted hover:text-danger cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                  <div className="flex gap-2">
                    <Input
                      value={subtaskDraft}
                      onChange={(e) => setSubtaskDraft(e.target.value)}
                      placeholder="Add checklist item..."
                      className="h-8 text-xs"
                    />
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={isPending}
                      onClick={() => {
                        if (!subtaskDraft.trim()) return;
                        startTransition(async () => {
                          const res = await createSubtask({
                            taskId: selectedTask.id,
                            title: subtaskDraft,
                          });
                          if (!res.ok) toast.error(res.error.message);
                          else {
                            setSubtaskDraft("");
                            router.refresh();
                          }
                        });
                      }}
                    >
                      Add
                    </Button>
                  </div>
                </div>
              </div>

              {/* Tags */}
              <div>
                <Label>Tags</Label>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {initialData.tags.map((tag) => {
                    const attached = selectedTask.tagIds.includes(tag.id);
                    return (
                      <button
                        key={tag.id}
                        type="button"
                        onClick={() => {
                          startTransition(async () => {
                            await toggleTaskTag(selectedTask.id, tag.id, !attached);
                            router.refresh();
                          });
                        }}
                        className={cn(
                          "rounded-full border px-2.5 py-0.5 text-xs font-medium cursor-pointer transition-colors",
                          attached
                            ? "border-brand bg-brand-subtle text-brand"
                            : "border-border-hairline text-ink-secondary hover:bg-subtle",
                        )}
                      >
                        #{tag.name}
                      </button>
                    );
                  })}
                </div>
                <div className="mt-2 flex gap-2">
                  <Input
                    value={tagDraft}
                    onChange={(e) => setTagDraft(e.target.value)}
                    placeholder="Create new tag..."
                    className="h-8 text-xs"
                  />
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={isPending}
                    onClick={() => {
                      if (!tagDraft.trim()) return;
                      startTransition(async () => {
                        const res = await createTag({ name: tagDraft });
                        if (!res.ok) toast.error(res.error.message);
                        else {
                          setTagDraft("");
                          router.refresh();
                        }
                      });
                    }}
                  >
                    Create Tag
                  </Button>
                </div>
              </div>

              {/* Dependencies */}
              <div>
                <Label className="flex items-center gap-1.5">
                  <Link2 className="h-3.5 w-3.5" />
                  <span>Blocked By (Dependencies)</span>
                </Label>
                <div className="mt-2 space-y-1.5">
                  {selectedTask.dependsOnIds.map((depId) => (
                    <div
                      key={depId}
                      className="flex items-center justify-between rounded-md bg-subtle px-2.5 py-1.5 text-xs"
                    >
                      <span>{taskMap.get(depId)?.title ?? depId}</span>
                      <button
                        type="button"
                        onClick={() => {
                          startTransition(async () => {
                            await removeTaskDependency(selectedTask.id, depId);
                            router.refresh();
                          });
                        }}
                        className="text-ink-muted hover:text-danger cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                  <div className="flex gap-2">
                    <Select value={depDraft} onValueChange={setDepDraft}>
                      <SelectTrigger className="h-8 text-xs">
                        <SelectValue placeholder="Add prerequisite task..." />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">Select task...</SelectItem>
                        {tasks
                          .filter(
                            (t) =>
                              t.id !== selectedTask.id &&
                              !selectedTask.dependsOnIds.includes(t.id),
                          )
                          .map((t) => (
                            <SelectItem key={t.id} value={t.id}>
                              {t.title}
                            </SelectItem>
                          ))}
                      </SelectContent>
                    </Select>
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={isPending || depDraft === "none"}
                      onClick={() => {
                        if (depDraft === "none") return;
                        startTransition(async () => {
                          const res = await addTaskDependency({
                            taskId: selectedTask.id,
                            dependsOnTaskId: depDraft,
                          });
                          if (!res.ok) toast.error(res.error.message);
                          else {
                            setDepDraft("none");
                            router.refresh();
                          }
                        });
                      }}
                    >
                      Link
                    </Button>
                  </div>
                </div>
              </div>
            </div>

            <DialogFooter className="justify-between sm:justify-between">
              <Button
                variant="destructive"
                size="sm"
                disabled={isPending}
                onClick={() => {
                  startTransition(async () => {
                    const res = await deleteTask(selectedTask.id);
                    if (!res.ok) toast.error(res.error.message);
                    else {
                      setSelectedTaskId(null);
                      toast.success("Task deleted");
                      router.refresh();
                    }
                  });
                }}
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Delete</span>
              </Button>
              <Button variant="secondary" onClick={() => setSelectedTaskId(null)}>
                Close
              </Button>
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}
