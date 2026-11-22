import { z } from "zod";
import { recurrenceRuleSchema } from "@/lib/recurrence";

export const taskStatusSchema = z.enum(["todo", "in_progress", "blocked", "done", "archived"]);
export const taskPrioritySchema = z.enum(["low", "medium", "high", "urgent"]);

export const createTaskSchema = z
  .object({
    title: z.string().trim().min(1, "Task title is required").max(240),
    description: z.string().max(4000).default(""),
    status: taskStatusSchema.default("todo"),
    priority: taskPrioritySchema.default("medium"),
    projectId: z.string().uuid().nullable().optional(),
    goalId: z.string().uuid().nullable().optional(),
    dueAt: z.string().datetime().nullable().optional(),
    scheduledStartAt: z.string().datetime().nullable().optional(),
    scheduledEndAt: z.string().datetime().nullable().optional(),
    estimatedMinutes: z.number().int().positive().max(10_000).nullable().optional(),
    recurrenceRule: recurrenceRuleSchema.nullable().optional(),
    tagIds: z.array(z.string().uuid()).optional(),
    ignoreConflicts: z.boolean().optional(),
  })
  .refine(
    (data) => {
      if (!data.scheduledEndAt) return true;
      if (!data.scheduledStartAt) return false;
      return new Date(data.scheduledEndAt) > new Date(data.scheduledStartAt);
    },
    { path: ["scheduledEndAt"], message: "End time must be after start time" },
  );

export const updateTaskSchema = z
  .object({
    id: z.string().uuid(),
    title: z.string().trim().min(1).max(240).optional(),
    description: z.string().max(4000).optional(),
    status: taskStatusSchema.optional(),
    priority: taskPrioritySchema.optional(),
    projectId: z.string().uuid().nullable().optional(),
    goalId: z.string().uuid().nullable().optional(),
    dueAt: z.string().datetime().nullable().optional(),
    scheduledStartAt: z.string().datetime().nullable().optional(),
    scheduledEndAt: z.string().datetime().nullable().optional(),
    estimatedMinutes: z.number().int().positive().max(10_000).nullable().optional(),
    recurrenceRule: recurrenceRuleSchema.nullable().optional(),
    ignoreConflicts: z.boolean().optional(),
  })
  .refine(
    (data) => {
      if (!data.scheduledEndAt || !data.scheduledStartAt) return true;
      return new Date(data.scheduledEndAt) > new Date(data.scheduledStartAt);
    },
    { path: ["scheduledEndAt"], message: "End time must be after start time" },
  );

export const reorderTaskSchema = z.object({
  id: z.string().uuid(),
  status: taskStatusSchema,
  position: z.number().finite(),
});

export const createSubtaskSchema = z.object({
  taskId: z.string().uuid(),
  title: z.string().trim().min(1, "Subtask title required").max(200),
});

export const createProjectSchema = z.object({
  name: z.string().trim().min(1, "Project name is required").max(100),
  description: z.string().max(1000).default(""),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#2563EB"),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
});

export const updateProjectSchema = z.object({
  id: z.string().uuid(),
  name: z.string().trim().min(1).max(100).optional(),
  description: z.string().max(1000).optional(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  status: z.enum(["active", "completed", "archived"]).optional(),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
});

export const createTagSchema = z.object({
  name: z.string().trim().min(1, "Tag name required").max(40),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#475569"),
});

export const taskDependencySchema = z
  .object({
    taskId: z.string().uuid(),
    dependsOnTaskId: z.string().uuid(),
  })
  .refine((d) => d.taskId !== d.dependsOnTaskId, {
    message: "A task cannot depend on itself",
  });

export const manualTimeEntrySchema = z
  .object({
    taskId: z.string().uuid(),
    startedAt: z.string().datetime(),
    endedAt: z.string().datetime(),
    notes: z.string().max(500).default(""),
  })
  .refine((d) => new Date(d.endedAt) > new Date(d.startedAt), {
    path: ["endedAt"],
    message: "End time must be after start time",
  });

export type CreateTaskInput = z.infer<typeof createTaskSchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;
export type ReorderTaskInput = z.infer<typeof reorderTaskSchema>;
export type CreateProjectInput = z.infer<typeof createProjectSchema>;
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;
