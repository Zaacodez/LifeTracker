import { z } from "zod";

export const createRoutineSchema = z.object({
  name: z.string().trim().min(1, "Routine name required").max(80),
  timeOfDay: z.enum(["morning", "afternoon", "evening", "anytime"]).default("morning"),
  description: z.string().max(400).default(""),
});

export const createHabitSchema = z.object({
  name: z.string().trim().min(1, "Habit name required").max(120),
  category: z
    .enum(["health", "mindfulness", "learning", "productivity", "finance", "other"])
    .default("health"),
  frequencyType: z.enum(["daily", "weekly_target", "custom_days"]).default("daily"),
  targetPerPeriod: z.number().int().min(1).max(7).default(1),
  scheduledDays: z.array(z.number().int().min(1).max(7)).min(1).default([1, 2, 3, 4, 5, 6, 7]),
  graceDaysPerWeek: z.number().int().min(0).max(3).default(1),
  routineId: z.string().uuid().nullable().optional(),
  goalId: z.string().uuid().nullable().optional(),
  reminderTime: z
    .string()
    .regex(/^\d{2}:\d{2}(:\d{2})?$/)
    .nullable()
    .optional(),
});

export const logHabitSchema = z.object({
  habitId: z.string().uuid(),
  logDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  status: z.enum(["completed", "partial", "skipped_grace"]),
  note: z.string().max(300).default(""),
});

export type CreateRoutineInput = z.infer<typeof createRoutineSchema>;
export type CreateHabitInput = z.infer<typeof createHabitSchema>;
export type LogHabitInput = z.infer<typeof logHabitSchema>;
