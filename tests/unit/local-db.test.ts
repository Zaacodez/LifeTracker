import { describe, expect, it, vi } from "vitest";

// Mock Next.js server-only marker in Vitest node environment
vi.mock("server-only", () => ({}));

import { createLocalSupabaseAdapter, type LocalCookieAdapter } from "@/lib/local-db/client";
import { signLocalSessionToken, verifyLocalSessionToken } from "@/lib/local-db/session";
import {
  createSqliteDatabase,
  LOCAL_DEMO_EMAIL,
  LOCAL_DEMO_PASSWORD,
} from "@/lib/local-db/sqlite";

function createMemoryCookies(): LocalCookieAdapter {
  const jar = new Map<string, string>();
  return {
    get: (name) => jar.get(name),
    set: (name, value) => {
      jar.set(name, value);
    },
    delete: (name) => {
      jar.delete(name);
    },
  };
}

describe("Local SQLite database adapter & session security", () => {
  it("verifies valid HMAC session tokens and rejects tampered or expired tokens", async () => {
    const valid = await signLocalSessionToken({
      uid: "u1",
      email: "a@example.com",
      exp: Date.now() + 60_000,
    });
    expect((await verifyLocalSessionToken(valid))?.uid).toBe("u1");

    // Tamper signature
    const tampered = `${valid.slice(0, -2)}xx`;
    expect(await verifyLocalSessionToken(tampered)).toBeNull();

    // Expired token
    const expired = await signLocalSessionToken({
      uid: "u1",
      email: "a@example.com",
      exp: Date.now() - 1000,
    });
    expect(await verifyLocalSessionToken(expired)).toBeNull();
  });

  it("auto-seeds Demo Account and provisions new signups cleanly", async () => {
    const db = createSqliteDatabase(":memory:");
    const demoClient = createLocalSupabaseAdapter(db, createMemoryCookies());

    const signIn = await demoClient.auth.signInWithPassword({
      email: LOCAL_DEMO_EMAIL,
      password: LOCAL_DEMO_PASSWORD,
    });
    expect(signIn.error).toBeNull();
    expect(signIn.data.user?.email).toBe(LOCAL_DEMO_EMAIL);

    const { data: accounts } = await demoClient.from("finance_accounts").select("*");
    expect(accounts?.length).toBeGreaterThanOrEqual(3);

    // Register a brand new user
    const userClient = createLocalSupabaseAdapter(db, createMemoryCookies());
    const signUp = await userClient.auth.signUp({
      email: "newuser@example.com",
      password: "Password123!",
      options: { data: { full_name: "New Tester" } },
    });
    expect(signUp.error).toBeNull();

    const { data: cats } = await userClient.from("finance_categories").select("*");
    expect(cats).toHaveLength(10);

    const { data: widgets } = await userClient.from("dashboard_layouts").select("*");
    expect(widgets).toHaveLength(7);

    db.close();
  });

  it("enforces strict tenant isolation between User A and User B", async () => {
    const db = createSqliteDatabase(":memory:");
    const clientA = createLocalSupabaseAdapter(db, createMemoryCookies());
    const clientB = createLocalSupabaseAdapter(db, createMemoryCookies());

    const regA = await clientA.auth.signUp({
      email: "alice@example.com",
      password: "Password123!",
      options: { data: { full_name: "Alice" } },
    });
    await clientB.auth.signUp({
      email: "bob@example.com",
      password: "Password123!",
      options: { data: { full_name: "Bob" } },
    });

    const userAId = regA.data.user!.id;
    const { data: created } = await clientA
      .from("tasks")
      .insert({ user_id: userAId, title: "Alice Private Task" })
      .select("id")
      .single();

    expect(created?.id).toBeTruthy();

    // User B cannot see Alice's task
    const { data: bRows } = await clientB.from("tasks").select("*").eq("id", created!.id);
    expect(bRows).toHaveLength(0);

    // User B cannot delete Alice's task
    await clientB.from("tasks").delete().eq("id", created!.id);
    const { data: stillThere } = await clientA.from("tasks").select("title").eq("id", created!.id).single();
    expect(stillThere?.title).toBe("Alice Private Task");

    db.close();
  });

  it("executes atomic finance RPCs (record_transaction, transfer, delete, reconcile) with budget alerts", async () => {
    const db = createSqliteDatabase(":memory:");
    const client = createLocalSupabaseAdapter(db, createMemoryCookies());
    const reg = await client.auth.signUp({
      email: "fin@example.com",
      password: "Password123!",
      options: { data: { full_name: "Fin" } },
    });
    const uid = reg.data.user!.id;

    const { data: acc1 } = await client
      .from("finance_accounts")
      .insert({
        user_id: uid,
        name: "Checking",
        account_type: "checking",
        initial_balance: "1000.00",
        current_balance: "1000.00",
      })
      .select("id")
      .single();

    const { data: acc2 } = await client
      .from("finance_accounts")
      .insert({
        user_id: uid,
        name: "Savings",
        account_type: "savings",
        initial_balance: "500.00",
        current_balance: "500.00",
      })
      .select("id")
      .single();

    const { data: diningCat } = await client
      .from("finance_categories")
      .select("id")
      .eq("name", "Dining")
      .eq("type", "expense")
      .single();

    await client.from("budgets").insert({
      user_id: uid,
      category_id: diningCat!.id,
      month_date: "2026-11-01",
      limit_amount: "100.00",
      alert_threshold_pct: 80,
    });

    // Record expense crossing 80% budget threshold + check idempotency
    const tx1 = await client.rpc("record_transaction", {
      p_account_id: acc1!.id,
      p_type: "expense",
      p_amount: "85.50",
      p_occurred_on: "2026-11-22",
      p_category_id: diningCat!.id,
      p_merchant: "Bistro",
      p_idempotency_key: "tx-unique-1",
    });
    expect(tx1.error).toBeNull();

    // Duplicate idempotency key must NOT deduct balance twice
    await client.rpc("record_transaction", {
      p_account_id: acc1!.id,
      p_type: "expense",
      p_amount: "85.50",
      p_occurred_on: "2026-11-22",
      p_category_id: diningCat!.id,
      p_merchant: "Bistro",
      p_idempotency_key: "tx-unique-1",
    });

    const { data: notifs } = await client.from("notifications").select("*");
    expect(notifs?.some((n) => n.category === "budget_alert")).toBe(true);

    // Atomic wallet transfer ($200 Checking -> Savings)
    const tr = await client.rpc("create_account_transfer", {
      p_from_account_id: acc1!.id,
      p_to_account_id: acc2!.id,
      p_amount: "200.00",
      p_occurred_on: "2026-11-22",
      p_notes: "Save",
    });
    expect(tr.error).toBeNull();

    const rec1 = await client.rpc("reconcile_account_balance", { p_account_id: acc1!.id });
    const rec2 = await client.rpc("reconcile_account_balance", { p_account_id: acc2!.id });
    expect(rec1.data?.[0]?.stored_balance).toBe("714.50");
    expect(rec1.data?.[0]?.is_reconciled).toBe(true);
    expect(rec2.data?.[0]?.stored_balance).toBe("700.00");
    expect(rec2.data?.[0]?.is_reconciled).toBe(true);

    // Atomic transfer deletion reverses BOTH wallets
    await client.rpc("delete_transaction_atomic", {
      p_transaction_id: tr.data![0]!.out_transaction_id,
    });
    const recAfter = await client.rpc("reconcile_account_balance", { p_account_id: acc1!.id });
    expect(recAfter.data?.[0]?.stored_balance).toBe("914.50");
    expect(recAfter.data?.[0]?.is_reconciled).toBe(true);

    db.close();
  });
});
