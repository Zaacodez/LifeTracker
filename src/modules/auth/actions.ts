"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  getDbProvider,
  getPublicEnv,
  getServerEnv,
  isDatabaseReady,
  isDemoConfigured,
} from "@/lib/env";
import { fail, mapZodError, ok, type ActionResult } from "@/lib/errors";
import {
  isAppLanguage,
  LANGUAGE_COOKIE_MAX_AGE,
  LANGUAGE_COOKIE_NAME,
  languageToDefaultLocale,
  normalizeLanguage,
} from "@/lib/i18n/config";
import { LOCAL_DEMO_EMAIL, LOCAL_DEMO_PASSWORD } from "@/lib/local-db/sqlite";
import { logger } from "@/lib/logger";
import { centsToDecimalString, parseMoneyToCents } from "@/lib/money";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  forgotPasswordSchema,
  loginSchema,
  onboardingSchema,
  resetPasswordSchema,
  signupSchema,
  type ForgotPasswordInput,
  type LoginInput,
  type OnboardingInput,
  type ResetPasswordInput,
  type SignupInput,
} from "./schema";

async function syncLanguageOnSignIn(
  supabase: NonNullable<Awaited<ReturnType<typeof createServerSupabaseClient>>>,
  userId: string,
  profileLocale?: string | null,
): Promise<void> {
  const cookieStore = await cookies();
  const cookieVal = cookieStore.get(LANGUAGE_COOKIE_NAME)?.value;

  if (isAppLanguage(cookieVal)) {
    const targetLocale = languageToDefaultLocale(cookieVal, profileLocale);
    if (targetLocale !== profileLocale) {
      await supabase.from("profiles").update({ locale: targetLocale }).eq("id", userId);
    }
    return;
  }

  if (profileLocale) {
    const resolved = normalizeLanguage(profileLocale);
    const { NEXT_PUBLIC_APP_URL } = getPublicEnv();
    cookieStore.set(LANGUAGE_COOKIE_NAME, resolved, {
      path: "/",
      maxAge: LANGUAGE_COOKIE_MAX_AGE,
      sameSite: "lax",
      httpOnly: false,
      secure: process.env.NODE_ENV === "production" && NEXT_PUBLIC_APP_URL.startsWith("https://"),
    });
  }
}

export async function signInWithPassword(
  input: LoginInput,
): Promise<ActionResult<{ redirectTo: string }>> {
  if (!isDatabaseReady()) {
    return fail("INTERNAL_ERROR", "Database is not configured. Check your environment variables.");
  }

  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) {
    return mapZodError(parsed.error, "Invalid login credentials");
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return fail("INTERNAL_ERROR", "Unable to initialize authentication client.");
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error || !data.user) {
    logger.warn("auth", "Sign in failed", { reason: error?.message ?? "unknown" });
    return fail("UNAUTHORIZED", "Invalid email or password.");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("onboarding_completed, locale")
    .eq("id", data.user.id)
    .maybeSingle();

  await syncLanguageOnSignIn(supabase, data.user.id, profile?.locale);

  revalidatePath("/", "layout");
  return ok({
    redirectTo: profile && !profile.onboarding_completed ? "/onboarding" : "/dashboard",
  });
}

export async function signUpWithPassword(
  input: SignupInput,
): Promise<ActionResult<{ redirectTo?: string; requiresEmailConfirmation: boolean }>> {
  if (!isDatabaseReady()) {
    return fail("INTERNAL_ERROR", "Database is not configured. Check your environment variables.");
  }

  const parsed = signupSchema.safeParse(input);
  if (!parsed.success) {
    return mapZodError(parsed.error, "Please review your registration details");
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return fail("INTERNAL_ERROR", "Unable to initialize authentication client.");
  }

  const { NEXT_PUBLIC_APP_URL } = getPublicEnv();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: { full_name: parsed.data.fullName },
      emailRedirectTo: `${NEXT_PUBLIC_APP_URL}/api/auth/callback`,
    },
  });

  if (error) {
    logger.warn("auth", "Sign up failed", { reason: error.message });
    return fail("VALIDATION_ERROR", error.message);
  }

  if (data.session) {
    revalidatePath("/", "layout");
    return ok({ redirectTo: "/onboarding", requiresEmailConfirmation: false });
  }

  return ok({ requiresEmailConfirmation: true });
}

export async function signInAsDemo(): Promise<ActionResult<{ redirectTo: string }>> {
  if (!isDemoConfigured()) {
    return fail(
      "INTERNAL_ERROR",
      "Demo account is not configured. Set DEMO_USER_EMAIL and DEMO_USER_PASSWORD.",
    );
  }

  const provider = getDbProvider();
  const serverEnv = getServerEnv();
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return fail("INTERNAL_ERROR", "Unable to initialize authentication client.");
  }

  const demoEmail = provider === "local" ? LOCAL_DEMO_EMAIL : serverEnv.DEMO_USER_EMAIL!;
  const demoPassword = provider === "local" ? LOCAL_DEMO_PASSWORD : serverEnv.DEMO_USER_PASSWORD!;

  const { data, error } = await supabase.auth.signInWithPassword({
    email: demoEmail,
    password: demoPassword,
  });

  if (error) {
    logger.error("auth", "Demo sign in failed", { reason: error.message });
    return fail("INTERNAL_ERROR", "Demo workspace is currently unavailable.");
  }

  if (data.user) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("locale")
      .eq("id", data.user.id)
      .maybeSingle();
    await syncLanguageOnSignIn(supabase, data.user.id, profile?.locale);
  }

  revalidatePath("/", "layout");
  return ok({ redirectTo: "/dashboard" });
}

export async function requestPasswordReset(
  input: ForgotPasswordInput,
): Promise<ActionResult<{ sent: boolean }>> {
  if (!isDatabaseReady()) {
    return fail("INTERNAL_ERROR", "Database is not configured.");
  }

  const parsed = forgotPasswordSchema.safeParse(input);
  if (!parsed.success) {
    return mapZodError(parsed.error, "Enter a valid email address");
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return fail("INTERNAL_ERROR", "Unable to initialize authentication client.");
  }

  const { NEXT_PUBLIC_APP_URL } = getPublicEnv();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${NEXT_PUBLIC_APP_URL}/api/auth/callback?next=/reset-password`,
  });

  if (error) {
    logger.warn("auth", "Password reset request error", { reason: error.message });
  }

  // Always return generic success to avoid email enumeration.
  return ok({ sent: true });
}

export async function updatePassword(
  input: ResetPasswordInput,
): Promise<ActionResult<{ updated: boolean }>> {
  const parsed = resetPasswordSchema.safeParse(input);
  if (!parsed.success) {
    return mapZodError(parsed.error, "Invalid password");
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return fail("INTERNAL_ERROR", "Supabase is not configured.");
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return fail("UNAUTHORIZED", "Session expired. Please request a new password reset link.");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("is_demo")
    .eq("id", user.id)
    .maybeSingle();

  if (profile?.is_demo) {
    return fail("FORBIDDEN", "Demo workspace credentials cannot be modified.");
  }

  const { error } = await supabase.auth.updateUser({
    password: parsed.data.password,
  });

  if (error) {
    return fail("VALIDATION_ERROR", error.message);
  }

  return ok({ updated: true });
}

export async function signOut(): Promise<void> {
  const supabase = await createServerSupabaseClient();
  if (supabase) {
    await supabase.auth.signOut();
  }
  revalidatePath("/", "layout");
  redirect("/login");
}

export async function completeOnboarding(
  input: OnboardingInput,
): Promise<ActionResult<{ redirectTo: string }>> {
  const parsed = onboardingSchema.safeParse(input);
  if (!parsed.success) {
    return mapZodError(parsed.error, "Please check your onboarding selections");
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return fail("INTERNAL_ERROR", "Supabase is not configured.");
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return fail("UNAUTHORIZED", "Please sign in to complete setup.");
  }

  const { error: profileError } = await supabase
    .from("profiles")
    .update({
      full_name: parsed.data.fullName,
      timezone: parsed.data.timezone,
      locale: parsed.data.locale,
      currency: parsed.data.currency,
      onboarding_completed: true,
    })
    .eq("id", user.id);

  if (profileError) {
    logger.error("auth", "Onboarding profile update failed", { error: profileError.message });
    return fail("INTERNAL_ERROR", "Could not save your profile preferences.");
  }

  if (parsed.data.starterAccountName && parsed.data.starterAccountName.length > 0) {
    const balanceCents =
      parsed.data.starterAccountBalance && parsed.data.starterAccountBalance.length > 0
        ? parseMoneyToCents(parsed.data.starterAccountBalance)
        : 0;
    const balanceDecimal = centsToDecimalString(balanceCents);

    const { error: accountError } = await supabase.from("finance_accounts").insert({
      user_id: user.id,
      name: parsed.data.starterAccountName,
      account_type: "checking",
      initial_balance: balanceDecimal,
      current_balance: balanceDecimal,
    });

    if (accountError) {
      logger.warn("auth", "Optional starter account insert failed", {
        error: accountError.message,
      });
    }
  }

  if (parsed.data.starterGoalTitle && parsed.data.starterGoalTitle.length > 0) {
    const { error: goalError } = await supabase.from("goals").insert({
      user_id: user.id,
      title: parsed.data.starterGoalTitle,
      horizon: "short_term",
      category: "personal",
      progress_mode: "milestones",
    });

    if (goalError) {
      logger.warn("auth", "Optional starter goal insert failed", { error: goalError.message });
    }
  }

  revalidatePath("/", "layout");
  revalidatePath("/dashboard");
  return ok({ redirectTo: "/dashboard" });
}
