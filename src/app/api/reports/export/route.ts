import { NextResponse, type NextRequest } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { rowsToCsv } from "@/modules/reports/service";

const VALID_SCOPES = new Set(["transactions", "tasks", "habits", "goals", "all"]);
const VALID_FORMATS = new Set(["csv", "json"]);

export async function GET(request: NextRequest) {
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

  const { searchParams } = request.nextUrl;
  const scope = searchParams.get("scope") ?? "transactions";
  const format = searchParams.get("format") ?? "json";

  if (!VALID_SCOPES.has(scope) || !VALID_FORMATS.has(format)) {
    return NextResponse.json(
      { ok: false, error: { code: "VALIDATION_ERROR", message: "Invalid scope or format." } },
      { status: 400 },
    );
  }

  const today = new Date().toISOString().slice(0, 10);

  if (scope === "all") {
    const [profileRes, tasksRes, txRes, accountsRes, habitsRes, logsRes, goalsRes, eventsRes] =
      await Promise.all([
        supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
        supabase.from("tasks").select("*").eq("user_id", user.id),
        supabase.from("transactions").select("*").eq("user_id", user.id),
        supabase.from("finance_accounts").select("*").eq("user_id", user.id),
        supabase.from("habits").select("*").eq("user_id", user.id),
        supabase.from("habit_logs").select("*").eq("user_id", user.id),
        supabase.from("goals").select("*").eq("user_id", user.id),
        supabase.from("calendar_events").select("*").eq("user_id", user.id),
      ]);

    const payload = {
      exportedAt: new Date().toISOString(),
      profile: profileRes.data,
      accounts: accountsRes.data ?? [],
      transactions: txRes.data ?? [],
      tasks: tasksRes.data ?? [],
      habits: habitsRes.data ?? [],
      habitLogs: logsRes.data ?? [],
      goals: goalsRes.data ?? [],
      calendarEvents: eventsRes.data ?? [],
    };

    return new Response(JSON.stringify(payload, null, 2), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="lifetracker-export-${today}.json"`,
        "Cache-Control": "no-store",
      },
    });
  }

  let rows: Array<Record<string, unknown>> = [];
  let columns: string[] = [];

  if (scope === "transactions") {
    const { data } = await supabase
      .from("transactions")
      .select("occurred_on, type, transfer_direction, amount, merchant, notes, account_id, category_id")
      .eq("user_id", user.id)
      .order("occurred_on", { ascending: false });
    rows = (data ?? []) as Array<Record<string, unknown>>;
    columns = [
      "occurred_on",
      "type",
      "transfer_direction",
      "amount",
      "merchant",
      "notes",
      "account_id",
      "category_id",
    ];
  } else if (scope === "tasks") {
    const { data } = await supabase
      .from("tasks")
      .select("title, status, priority, due_at, completed_at, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });
    rows = (data ?? []) as Array<Record<string, unknown>>;
    columns = ["title", "status", "priority", "due_at", "completed_at", "created_at"];
  } else if (scope === "habits") {
    const { data } = await supabase
      .from("habits")
      .select("name, category, frequency_type, grace_days_per_week, is_archived, created_at")
      .eq("user_id", user.id);
    rows = (data ?? []) as Array<Record<string, unknown>>;
    columns = [
      "name",
      "category",
      "frequency_type",
      "grace_days_per_week",
      "is_archived",
      "created_at",
    ];
  } else if (scope === "goals") {
    const { data } = await supabase
      .from("goals")
      .select("title, horizon, category, status, progress_mode, target_date, completed_at")
      .eq("user_id", user.id);
    rows = (data ?? []) as Array<Record<string, unknown>>;
    columns = [
      "title",
      "horizon",
      "category",
      "status",
      "progress_mode",
      "target_date",
      "completed_at",
    ];
  }

  if (format === "csv") {
    const csv = rowsToCsv(columns, rows);
    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="lifetracker-${scope}-${today}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  }

  return new Response(JSON.stringify(rows, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="lifetracker-${scope}-${today}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
