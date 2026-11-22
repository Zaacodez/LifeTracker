import { revalidatePath } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import { centsToDecimalString, parseMoneyToCents } from "@/lib/money";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  aiActionTypeSchema,
  createCalendarEventProposalPayloadSchema,
  createHabitProposalPayloadSchema,
  createTaskProposalPayloadSchema,
  upsertBudgetProposalPayloadSchema,
} from "@/modules/ai/schema";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id: proposalId } = await context.params;
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json(
      { ok: false, error: { code: "INTERNAL_ERROR", message: "Supabase not configured." } },
      { status: 500 },
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json(
      { ok: false, error: { code: "UNAUTHORIZED", message: "Authentication required." } },
      { status: 401 },
    );
  }

  const { data: existing } = await supabase
    .from("ai_action_proposals")
    .select("*")
    .eq("id", proposalId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json(
      { ok: false, error: { code: "NOT_FOUND", message: "Proposal not found." } },
      { status: 404 },
    );
  }

  if (existing.status !== "pending") {
    return NextResponse.json(
      { ok: false, error: { code: "CONFLICT", message: `Proposal already ${existing.status}.` } },
      { status: 409 },
    );
  }

  if (new Date(existing.expires_at).getTime() <= Date.now()) {
    await supabase
      .from("ai_action_proposals")
      .update({ status: "expired", resolved_at: new Date().toISOString() })
      .eq("id", existing.id)
      .eq("user_id", user.id);

    return NextResponse.json(
      { ok: false, error: { code: "EXPIRED", message: "Proposal expired. Ask the assistant again." } },
      { status: 410 },
    );
  }

  const actionTypeParsed = aiActionTypeSchema.safeParse(existing.action_type);
  if (!actionTypeParsed.success) {
    return NextResponse.json(
      { ok: false, error: { code: "VALIDATION_ERROR", message: "Unsupported action type." } },
      { status: 400 },
    );
  }

  // Atomic single-use claim before executing domain mutation
  const { data: claimed, error: claimErr } = await supabase
    .from("ai_action_proposals")
    .update({ status: "confirmed", resolved_at: new Date().toISOString() })
    .eq("id", existing.id)
    .eq("user_id", user.id)
    .eq("status", "pending")
    .select("id")
    .maybeSingle();

  if (claimErr || !claimed) {
    return NextResponse.json(
      { ok: false, error: { code: "CONFLICT", message: "Proposal already processed." } },
      { status: 409 },
    );
  }

  let createdId: string | null = null;

  switch (actionTypeParsed.data) {
    case "create_task": {
      const p = createTaskProposalPayloadSchema.safeParse(existing.payload);
      if (!p.success) {
        return NextResponse.json(
          { ok: false, error: { code: "VALIDATION_ERROR", message: "Invalid task payload." } },
          { status: 400 },
        );
      }
      const { data } = await supabase
        .from("tasks")
        .insert({
          user_id: user.id,
          title: p.data.title,
          description: p.data.description,
          priority: p.data.priority,
          due_at: p.data.dueAt ?? null,
        })
        .select("id")
        .single();
      createdId = data?.id ?? null;
      revalidatePath("/tasks");
      revalidatePath("/dashboard");
      break;
    }

    case "create_calendar_event": {
      const p = createCalendarEventProposalPayloadSchema.safeParse(existing.payload);
      if (!p.success) {
        return NextResponse.json(
          { ok: false, error: { code: "VALIDATION_ERROR", message: "Invalid event payload." } },
          { status: 400 },
        );
      }
      const { data } = await supabase
        .from("calendar_events")
        .insert({
          user_id: user.id,
          title: p.data.title,
          description: p.data.description,
          category: p.data.category,
          starts_at: p.data.startsAt,
          ends_at: p.data.endsAt,
        })
        .select("id")
        .single();
      createdId = data?.id ?? null;
      revalidatePath("/calendar");
      revalidatePath("/dashboard");
      break;
    }

    case "create_habit": {
      const p = createHabitProposalPayloadSchema.safeParse(existing.payload);
      if (!p.success) {
        return NextResponse.json(
          { ok: false, error: { code: "VALIDATION_ERROR", message: "Invalid habit payload." } },
          { status: 400 },
        );
      }
      const { data } = await supabase
        .from("habits")
        .insert({
          user_id: user.id,
          name: p.data.name,
          category: p.data.category,
          frequency_type: p.data.frequencyType,
          grace_days_per_week: p.data.graceDaysPerWeek,
        })
        .select("id")
        .single();
      createdId = data?.id ?? null;
      revalidatePath("/habits");
      revalidatePath("/dashboard");
      break;
    }

    case "upsert_budget": {
      const p = upsertBudgetProposalPayloadSchema.safeParse(existing.payload);
      if (!p.success) {
        return NextResponse.json(
          { ok: false, error: { code: "VALIDATION_ERROR", message: "Invalid budget payload." } },
          { status: 400 },
        );
      }
      const { data: cat } = await supabase
        .from("finance_categories")
        .select("id")
        .eq("user_id", user.id)
        .eq("type", "expense")
        .ilike("name", p.data.categoryName)
        .maybeSingle();

      if (!cat) {
        return NextResponse.json(
          {
            ok: false,
            error: {
              code: "NOT_FOUND",
              message: `Expense category "${p.data.categoryName}" not found.`,
            },
          },
          { status: 404 },
        );
      }

      const { data } = await supabase
        .from("budgets")
        .upsert(
          {
            user_id: user.id,
            category_id: cat.id,
            month_date: p.data.monthDate,
            limit_amount: centsToDecimalString(parseMoneyToCents(p.data.limitAmount)),
            alert_threshold_pct: p.data.alertThresholdPct,
          },
          { onConflict: "user_id,category_id,month_date" },
        )
        .select("id")
        .single();
      createdId = data?.id ?? null;
      revalidatePath("/finance");
      revalidatePath("/dashboard");
      break;
    }
  }

  return NextResponse.json({ ok: true, data: { confirmed: true, createdId } });
}
