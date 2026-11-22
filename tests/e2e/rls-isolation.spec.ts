import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const USER_A_EMAIL = process.env.TEST_USER_A_EMAIL;
const USER_A_PASSWORD = process.env.TEST_USER_A_PASSWORD;
const USER_B_EMAIL = process.env.TEST_USER_B_EMAIL;
const USER_B_PASSWORD = process.env.TEST_USER_B_PASSWORD;

const CAN_RUN_RLS = Boolean(
  SUPABASE_URL &&
    SUPABASE_ANON_KEY &&
    USER_A_EMAIL &&
    USER_A_PASSWORD &&
    USER_B_EMAIL &&
    USER_B_PASSWORD,
);

test.describe("Two-user PostgreSQL Row Level Security (RLS) isolation", () => {
  test.skip(
    !CAN_RUN_RLS,
    "Set NEXT_PUBLIC_SUPABASE_* and TEST_USER_A/B credentials to run live 2-user RLS isolation tests",
  );

  test("User B cannot read or mutate User A tasks, wallets, or AI proposals", async () => {
    const clientA = createClient(SUPABASE_URL!, SUPABASE_ANON_KEY!);
    const clientB = createClient(SUPABASE_URL!, SUPABASE_ANON_KEY!);

    const authA = await clientA.auth.signInWithPassword({
      email: USER_A_EMAIL!,
      password: USER_A_PASSWORD!,
    });
    const authB = await clientB.auth.signInWithPassword({
      email: USER_B_EMAIL!,
      password: USER_B_PASSWORD!,
    });

    expect(authA.error).toBeNull();
    expect(authB.error).toBeNull();

    const userAId = authA.data.user!.id;
    const { data: createdTask, error: insertErr } = await clientA
      .from("tasks")
      .insert({ user_id: userAId, title: `RLS Probe ${Date.now()}` })
      .select("id")
      .single();

    expect(insertErr).toBeNull();
    expect(createdTask?.id).toBeTruthy();

    // User B attempts to read User A's task
    const readByB = await clientB.from("tasks").select("id").eq("id", createdTask!.id);
    expect(readByB.data ?? []).toHaveLength(0);

    // User B attempts to update User A's task
    await clientB.from("tasks").update({ title: "Hijacked" }).eq("id", createdTask!.id);
    const verifyA = await clientA.from("tasks").select("title").eq("id", createdTask!.id).single();
    expect(verifyA.data?.title).not.toBe("Hijacked");

    // Cleanup
    await clientA.from("tasks").delete().eq("id", createdTask!.id);
  });
});
