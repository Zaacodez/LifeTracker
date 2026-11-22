"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { fail, mapZodError, ok, type ActionResult } from "@/lib/errors";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { generateAndCacheDailyInsight } from "@/modules/ai/orchestrator";
import { getCurrentProfile } from "@/modules/settings/queries";

const widgetKeySchema = z.enum([
  "kpi_summary",
  "today_tasks",
  "today_habits",
  "upcoming_schedule",
  "finance_pulse",
  "goal_progress",
  "ai_daily_brief",
]);

const updateLayoutSchema = z.array(
  z.object({
    widgetKey: widgetKeySchema,
    position: z.number().int().min(0).max(20),
    isVisible: z.boolean(),
  }),
);

export async function markNotificationRead(
  notificationId?: string,
): Promise<ActionResult<{ updated: boolean }>> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return fail("INTERNAL_ERROR", "Supabase is not configured.");
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return fail("UNAUTHORIZED", "Authentication required.");
  }

  const query = supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("user_id", user.id)
    .is("read_at", null);

  const { error } = notificationId ? await query.eq("id", notificationId) : await query;

  if (error) {
    return fail("INTERNAL_ERROR", "Could not update notification status.");
  }

  revalidatePath("/", "layout");
  return ok({ updated: true });
}

export async function updateDashboardLayout(
  items: Array<{
    widgetKey: z.infer<typeof widgetKeySchema>;
    position: number;
    isVisible: boolean;
  }>,
): Promise<ActionResult<{ saved: boolean }>> {
  const parsed = updateLayoutSchema.safeParse(items);
  if (!parsed.success) return mapZodError(parsed.error);

  const supabase = await createServerSupabaseClient();
  if (!supabase) return fail("INTERNAL_ERROR", "Supabase is not configured.");

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return fail("UNAUTHORIZED", "Authentication required.");

  const rows = parsed.data.map((item) => ({
    user_id: user.id,
    widget_key: item.widgetKey,
    position: item.position,
    is_visible: item.isVisible,
  }));

  const { error } = await supabase
    .from("dashboard_layouts")
    .upsert(rows, { onConflict: "user_id,widget_key" });

  if (error) return fail("INTERNAL_ERROR", error.message);

  revalidatePath("/dashboard");
  return ok({ saved: true });
}

export async function refreshDailyBrief(): Promise<ActionResult<{ refreshed: boolean }>> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return fail("INTERNAL_ERROR", "Supabase is not configured.");

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return fail("UNAUTHORIZED", "Authentication required.");

  const profile = await getCurrentProfile(supabase, user.id);
  await generateAndCacheDailyInsight(
    supabase,
    user.id,
    profile?.timezone ?? "UTC",
    profile?.currency ?? "USD",
    profile?.locale ?? "en-US",
  );

  revalidatePath("/dashboard");
  return ok({ refreshed: true });
}
