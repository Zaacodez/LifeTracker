import { z } from "zod";
import { isValidTimeZone } from "@/lib/dates";
import { MONEY_REGEX } from "@/lib/money";

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

export const signupSchema = z
  .object({
    fullName: z.string().trim().min(1, "Full name is required").max(80, "Name too long"),
    email: z.string().trim().email("Enter a valid email address"),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .max(128, "Password too long"),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  });

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
});

export const resetPasswordSchema = z
  .object({
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .max(128, "Password too long"),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  });

export const onboardingSchema = z.object({
  fullName: z.string().trim().min(1, "Name is required").max(80, "Name too long"),
  timezone: z.string().refine(isValidTimeZone, "Select a valid IANA timezone"),
  locale: z.string().trim().min(2).max(20).default("en-US"),
  currency: z.string().trim().length(3, "Currency must be a 3-letter ISO code").toUpperCase(),
  starterAccountName: z.string().trim().max(80).optional(),
  starterAccountBalance: z
    .string()
    .trim()
    .refine((val) => val === "" || MONEY_REGEX.test(val), "Enter a valid amount (max 2 decimals)")
    .optional(),
  starterGoalTitle: z.string().trim().max(160).optional(),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type SignupInput = z.infer<typeof signupSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
export type OnboardingInput = z.infer<typeof onboardingSchema>;
