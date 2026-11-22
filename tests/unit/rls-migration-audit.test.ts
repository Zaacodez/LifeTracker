import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = process.cwd();
const MIGRATIONS_DIR = path.join(ROOT, "supabase", "migrations");

const EXPECTED_TABLES = [
  "profiles",
  "dashboard_layouts",
  "notifications",
  "goals",
  "goal_milestones",
  "projects",
  "tasks",
  "task_subtasks",
  "tags",
  "task_tags",
  "task_dependencies",
  "time_entries",
  "finance_accounts",
  "finance_categories",
  "recurring_transactions",
  "savings_goals",
  "debts",
  "transactions",
  "budgets",
  "routines",
  "habits",
  "habit_logs",
  "calendar_events",
  "ai_conversations",
  "ai_messages",
  "ai_action_proposals",
  "ai_daily_insights",
  "ai_usage_logs",
] as const;

describe("Supabase SQL migrations & RLS security audit", () => {
  const schemaSql = fs.readFileSync(path.join(MIGRATIONS_DIR, "0001_initial_schema.sql"), "utf8");
  const rlsSql = fs.readFileSync(path.join(MIGRATIONS_DIR, "0002_rls_policies.sql"), "utf8");
  const rpcsSql = fs.readFileSync(
    path.join(MIGRATIONS_DIR, "0003_rpcs_and_triggers.sql"),
    "utf8",
  );

  it("defines all 28 domain tables cleanly", () => {
    const matches = [...schemaSql.matchAll(/CREATE TABLE public\.([a-z0-9_]+)/g)].map((m) => m[1]);
    expect(matches).toHaveLength(28);
    for (const table of EXPECTED_TABLES) {
      expect(matches).toContain(table);
    }
  });

  it("enables and forces RLS with CRUD auth.uid() policies on every table", () => {
    for (const table of EXPECTED_TABLES) {
      expect(rlsSql).toContain(`ALTER TABLE public.${table} ENABLE ROW LEVEL SECURITY;`);
      expect(rlsSql).toContain(`ALTER TABLE public.${table} FORCE ROW LEVEL SECURITY;`);
      expect(rlsSql).toContain(`CREATE POLICY "${table}_select_own" ON public.${table}`);
      expect(rlsSql).toContain(`CREATE POLICY "${table}_insert_own" ON public.${table}`);
      expect(rlsSql).toContain(`CREATE POLICY "${table}_update_own" ON public.${table}`);
      expect(rlsSql).toContain(`CREATE POLICY "${table}_delete_own" ON public.${table}`);
    }

    expect(rlsSql).toContain("(select auth.uid())");
  });

  it("hardens SECURITY DEFINER and atomic financial RPCs with fixed search_path", () => {
    expect(rpcsSql).toContain("CREATE OR REPLACE FUNCTION public.handle_new_user()");
    expect(rpcsSql).toMatch(/SECURITY DEFINER[\s\S]*SET search_path = public/);
    expect(rpcsSql).toContain("CREATE OR REPLACE FUNCTION public.record_transaction");
    expect(rpcsSql).toContain("CREATE OR REPLACE FUNCTION public.create_account_transfer");
    expect(rpcsSql).toContain("CREATE OR REPLACE FUNCTION public.delete_transaction_atomic");
  });
});
