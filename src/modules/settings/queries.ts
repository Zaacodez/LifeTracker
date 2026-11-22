import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

export type UserProfile = Database["public"]["Tables"]["profiles"]["Row"];
export type UserNotification = Database["public"]["Tables"]["notifications"]["Row"];

export async function getCurrentProfile(
  supabase: SupabaseClient<Database>,
  userId: string,
): Promise<UserProfile | null> {
  const { data } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", userId)
    .maybeSingle();

  return data;
}

export async function getRecentNotifications(
  supabase: SupabaseClient<Database>,
  userId: string,
  limit = 10,
): Promise<UserNotification[]> {
  const { data } = await supabase
    .from("notifications")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(limit);

  return data ?? [];
}
