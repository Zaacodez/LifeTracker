"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@supabase/supabase-js";
import { getDbProvider, getPublicEnv, getServerEnv } from "@/lib/env";
import { fail, mapZodError, ok, type ActionResult } from "@/lib/errors";
import { getLocalDatabase } from "@/lib/local-db/sqlite";
import { logger } from "@/lib/logger";
import type { Database } from "@/lib/supabase/database.types";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  changePasswordSchema,
  deleteAccountSchema,
  notificationPrefsSchema,
  profileSettingsSchema,
  themeSettingsSchema,
  type ChangePasswordInput,
  type DeleteAccountInput,
  type NotificationPrefsInput,
  type ProfileSettingsInput,
  type ThemeSettingsInput,
} from "./schema";

export async function updateProfileSettings(
  input: ProfileSettingsInput,
): Promise<ActionResult<{ saved: boolean }>> {
  const parsed = profileSettingsSchema.safeParse(input);
  if (!parsed.success) {
    return mapZodError(parsed.error, "Invalid profile settings");
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return fail("INTERNAL_ERROR", "Supabase is not configured.");

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return fail("UNAUTHORIZED", "Authentication required.");

  const { error } = await supabase
    .from("profiles")
    .update({
      full_name: parsed.data.fullName,
      timezone: parsed.data.timezone,
      locale: parsed.data.locale,
      currency: parsed.data.currency,
      week_starts_on: parsed.data.weekStartsOn,
    })
    .eq("id", user.id);

  if (error) {
    logger.error("settings", "Profile update failed", { error: error.message });
    return fail("INTERNAL_ERROR", "Could not update profile.");
  }

  revalidatePath("/", "layout");
  revalidatePath("/settings");
  return ok({ saved: true });
}

export async function updateThemePreference(
  input: ThemeSettingsInput,
): Promise<ActionResult<{ theme: string }>> {
  const parsed = themeSettingsSchema.safeParse(input);
  if (!parsed.success) return mapZodError(parsed.error);

  const supabase = await createServerSupabaseClient();
  if (!supabase) return fail("INTERNAL_ERROR", "Supabase is not configured.");

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return fail("UNAUTHORIZED", "Authentication required.");

  const { error } = await supabase
    .from("profiles")
    .update({ theme: parsed.data.theme })
    .eq("id", user.id);

  if (error) return fail("INTERNAL_ERROR", "Could not save theme preference.");

  revalidatePath("/", "layout");
  return ok({ theme: parsed.data.theme });
}

export async function updateNotificationPrefs(
  input: NotificationPrefsInput,
): Promise<ActionResult<{ saved: boolean }>> {
  const parsed = notificationPrefsSchema.safeParse(input);
  if (!parsed.success) return mapZodError(parsed.error);

  const supabase = await createServerSupabaseClient();
  if (!supabase) return fail("INTERNAL_ERROR", "Supabase is not configured.");

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return fail("UNAUTHORIZED", "Authentication required.");

  const { error } = await supabase
    .from("profiles")
    .update({ notification_prefs: parsed.data })
    .eq("id", user.id);

  if (error) return fail("INTERNAL_ERROR", "Could not save notification preferences.");

  revalidatePath("/settings");
  return ok({ saved: true });
}

export async function changeAccountPassword(
  input: ChangePasswordInput,
): Promise<ActionResult<{ updated: boolean }>> {
  const parsed = changePasswordSchema.safeParse(input);
  if (!parsed.success) return mapZodError(parsed.error, "Invalid password");

  const supabase = await createServerSupabaseClient();
  if (!supabase) return fail("INTERNAL_ERROR", "Supabase is not configured.");

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return fail("UNAUTHORIZED", "Authentication required.");

  const { data: profile } = await supabase
    .from("profiles")
    .select("is_demo")
    .eq("id", user.id)
    .maybeSingle();

  if (profile?.is_demo) {
    return fail("FORBIDDEN", "Demo account credentials cannot be changed.");
  }

  const { error } = await supabase.auth.updateUser({ password: parsed.data.newPassword });
  if (error) return fail("VALIDATION_ERROR", error.message);

  return ok({ updated: true });
}

export async function deleteOwnAccount(
  input: DeleteAccountInput,
): Promise<ActionResult<{ deleted: boolean }>> {
  const parsed = deleteAccountSchema.safeParse(input);
  if (!parsed.success) return mapZodError(parsed.error);

  const supabase = await createServerSupabaseClient();
  if (!supabase) return fail("INTERNAL_ERROR", "Supabase is not configured.");

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !user.email) return fail("UNAUTHORIZED", "Authentication required.");

  const { data: profile } = await supabase
    .from("profiles")
    .select("is_demo")
    .eq("id", user.id)
    .maybeSingle();

  if (profile?.is_demo) {
    return fail("FORBIDDEN", "The shared Demo Account cannot be deleted.");
  }

  if (parsed.data.confirmationEmail.toLowerCase() !== user.email.toLowerCase()) {
    return fail("VALIDATION_ERROR", "Confirmation email does not match your account email.");
  }

  if (getDbProvider() === "local") {
    const db = getLocalDatabase();
    db.prepare("DELETE FROM local_users WHERE id = ?").run(user.id);
    await supabase.auth.signOut();
    revalidatePath("/", "layout");
    return ok({ deleted: true });
  }

  const { NEXT_PUBLIC_SUPABASE_URL } = getPublicEnv();
  const { SUPABASE_SERVICE_ROLE_KEY } = getServerEnv();
  if (!NEXT_PUBLIC_SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    return fail(
      "INTERNAL_ERROR",
      "Self-service deletion requires SUPABASE_SERVICE_ROLE_KEY configuration on the server.",
    );
  }

  const adminClient = createClient<Database>(
    NEXT_PUBLIC_SUPABASE_URL,
    SUPABASE_SERVICE_ROLE_KEY,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );

  const { error } = await adminClient.auth.admin.deleteUser(user.id);
  if (error) {
    logger.error("settings", "Account deletion failed", { error: error.message });
    return fail("INTERNAL_ERROR", "Could not delete account.");
  }

  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  return ok({ deleted: true });
}
