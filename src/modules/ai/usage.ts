import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

const STANDARD_DAILY_REQUEST_LIMIT = 40;
const DEMO_DAILY_REQUEST_LIMIT = 10;

export async function checkAiDailyQuota(
  supabase: SupabaseClient<Database>,
  userId: string,
  isDemo: boolean,
  usageDate: string,
): Promise<{ allowed: boolean; remaining: number; limit: number }> {
  const limit = isDemo ? DEMO_DAILY_REQUEST_LIMIT : STANDARD_DAILY_REQUEST_LIMIT;

  const { data } = await supabase
    .from("ai_usage_logs")
    .select("request_count")
    .eq("user_id", userId)
    .eq("usage_date", usageDate)
    .maybeSingle();

  const used = data?.request_count ?? 0;
  return {
    allowed: used < limit,
    remaining: Math.max(0, limit - used),
    limit,
  };
}

export async function recordAiUsage(
  supabase: SupabaseClient<Database>,
  userId: string,
  usageDate: string,
  inputTokens: number,
  outputTokens: number,
): Promise<void> {
  const { data: existing } = await supabase
    .from("ai_usage_logs")
    .select("id, request_count, input_tokens, output_tokens")
    .eq("user_id", userId)
    .eq("usage_date", usageDate)
    .maybeSingle();

  if (existing) {
    await supabase
      .from("ai_usage_logs")
      .update({
        request_count: existing.request_count + 1,
        input_tokens: existing.input_tokens + Math.max(0, inputTokens),
        output_tokens: existing.output_tokens + Math.max(0, outputTokens),
      })
      .eq("id", existing.id)
      .eq("user_id", userId);
  } else {
    await supabase.from("ai_usage_logs").insert({
      user_id: userId,
      usage_date: usageDate,
      request_count: 1,
      input_tokens: Math.max(0, inputTokens),
      output_tokens: Math.max(0, outputTokens),
    });
  }
}
