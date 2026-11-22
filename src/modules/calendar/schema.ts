import { z } from "zod";
import { recurrenceRuleSchema } from "@/lib/recurrence";

export const calendarCategorySchema = z.enum([
  "work",
  "personal",
  "health",
  "finance",
  "reminder",
  "other",
]);

export const createCalendarEventSchema = z
  .object({
    title: z.string().trim().min(1, "Event title is required").max(160),
    description: z.string().max(2000).default(""),
    location: z.string().max(200).default(""),
    category: calendarCategorySchema.default("personal"),
    color: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#2563EB"),
    startsAt: z.string().datetime(),
    endsAt: z.string().datetime(),
    isAllDay: z.boolean().default(false),
    recurrenceRule: recurrenceRuleSchema.nullable().optional(),
    reminderMinutesBefore: z.number().int().min(0).max(10_080).nullable().optional(),
    ignoreConflicts: z.boolean().optional(),
  })
  .refine((d) => new Date(d.endsAt) > new Date(d.startsAt), {
    path: ["endsAt"],
    message: "End time must be after start time",
  });

export const updateCalendarEventSchema = z.object({
  eventId: z.string().uuid(),
  scope: z.enum(["single", "series"]).default("series"),
  originalStartAt: z.string().datetime().nullable().optional(),
  title: z.string().trim().min(1).max(160).optional(),
  description: z.string().max(2000).optional(),
  location: z.string().max(200).optional(),
  category: calendarCategorySchema.optional(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  startsAt: z.string().datetime().optional(),
  endsAt: z.string().datetime().optional(),
  isAllDay: z.boolean().optional(),
  ignoreConflicts: z.boolean().optional(),
});

export const deleteCalendarEventSchema = z.object({
  eventId: z.string().uuid(),
  scope: z.enum(["single", "series"]).default("series"),
  originalStartAt: z.string().datetime().nullable().optional(),
});

export type CreateCalendarEventInput = z.infer<typeof createCalendarEventSchema>;
export type UpdateCalendarEventInput = z.infer<typeof updateCalendarEventSchema>;
export type DeleteCalendarEventInput = z.infer<typeof deleteCalendarEventSchema>;
