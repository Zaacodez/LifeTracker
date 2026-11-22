import { z } from "zod";

export const createGoalSchema = z.object({
  title: z.string().trim().min(1, "Goal title is required").max(160),
  description: z.string().max(1000).default(""),
  notes: z.string().max(4000).default(""),
  horizon: z.enum(["short_term", "long_term"]).default("short_term"),
  category: z.enum(["career", "finance", "health", "learning", "personal", "other"]).default("personal"),
  progressMode: z.enum(["manual", "milestones", "tasks", "savings"]).default("milestones"),
  manualProgress: z.number().int().min(0).max(100).default(0),
  targetDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
});

export const updateGoalSchema = z.object({
  id: z.string().uuid(),
  title: z.string().trim().min(1).max(160).optional(),
  notes: z.string().max(4000).optional(),
  status: z.enum(["active", "paused", "completed", "archived"]).optional(),
  progressMode: z.enum(["manual", "milestones", "tasks", "savings"]).optional(),
  manualProgress: z.number().int().min(0).max(100).optional(),
  targetDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
});

export const createMilestoneSchema = z.object({
  goalId: z.string().uuid(),
  title: z.string().trim().min(1, "Milestone title required").max(160),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
});

export type CreateGoalInput = z.infer<typeof createGoalSchema>;
export type UpdateGoalInput = z.infer<typeof updateGoalSchema>;
export type CreateMilestoneInput = z.infer<typeof createMilestoneSchema>;
