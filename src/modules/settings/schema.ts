import { z } from "zod";
import { isValidTimeZone } from "@/lib/dates";

export const profileSettingsSchema = z.object({
  fullName: z.string().trim().min(1, "Name is required").max(80, "Name too long"),
  timezone: z.string().refine(isValidTimeZone, "Invalid IANA timezone"),
  locale: z.string().trim().min(2).max(20),
  currency: z.string().trim().length(3, "Currency must be 3 letters").toUpperCase(),
  weekStartsOn: z.union([z.literal(0), z.literal(1)]),
});

export const themeSettingsSchema = z.object({
  theme: z.enum(["light", "dark", "system"]),
});

export const notificationPrefsSchema = z.object({
  budget_alerts: z.boolean(),
  task_reminders: z.boolean(),
  habit_reminders: z.boolean(),
  daily_ai_brief: z.boolean(),
});

export const changePasswordSchema = z
  .object({
    newPassword: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .max(128, "Password too long"),
    confirmPassword: z.string(),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  });

export const deleteAccountSchema = z.object({
  confirmationEmail: z.string().trim().email("Enter your account email to confirm"),
});

export type ProfileSettingsInput = z.infer<typeof profileSettingsSchema>;
export type ThemeSettingsInput = z.infer<typeof themeSettingsSchema>;
export type NotificationPrefsInput = z.infer<typeof notificationPrefsSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
export type DeleteAccountInput = z.infer<typeof deleteAccountSchema>;
