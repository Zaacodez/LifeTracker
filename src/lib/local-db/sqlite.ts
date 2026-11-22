import "server-only";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { LOCAL_SQLITE_SCHEMA } from "./schema";

export const LOCAL_DEMO_USER_ID = "00000000-0000-4000-8000-00000000de01";
export const LOCAL_DEMO_EMAIL = "demo@lifetracker.app";
export const LOCAL_DEMO_PASSWORD = process.env.DEMO_USER_PASSWORD || "LifeTrackerDemo!2026";

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  const actual = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, "hex");
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

export function provisionNewLocalUser(
  db: DatabaseSync,
  userId: string,
  fullName: string,
  opts: { isDemo?: boolean; onboardingCompleted?: boolean } = {},
) {
  const now = new Date().toISOString();

  db.prepare(
    `INSERT OR IGNORE INTO profiles (id, full_name, timezone, locale, currency, theme, week_starts_on, onboarding_completed, is_demo, created_at, updated_at)
     VALUES (?, ?, 'UTC', 'en-US', 'USD', 'light', 1, ?, ?, ?, ?)`,
  ).run(userId, fullName, opts.onboardingCompleted ? 1 : 0, opts.isDemo ? 1 : 0, now, now);

  const widgets = [
    "kpi_summary",
    "ai_daily_brief",
    "today_tasks",
    "today_habits",
    "upcoming_schedule",
    "finance_pulse",
    "goal_progress",
  ];
  const insertWidget = db.prepare(
    `INSERT OR IGNORE INTO dashboard_layouts (id, user_id, widget_key, position, is_visible, config, created_at, updated_at)
     VALUES (?, ?, ?, ?, 1, '{}', ?, ?)`,
  );
  widgets.forEach((key, idx) => {
    insertWidget.run(crypto.randomUUID(), userId, key, idx, now, now);
  });

  const starterCategories: Array<[string, "income" | "expense", string, string]> = [
    ["Salary", "income", "briefcase", "#059669"],
    ["Freelance", "income", "laptop", "#059669"],
    ["Housing", "expense", "home", "#475569"],
    ["Groceries", "expense", "shopping-cart", "#2563EB"],
    ["Dining", "expense", "utensils", "#D97706"],
    ["Transport", "expense", "car", "#475569"],
    ["Utilities", "expense", "zap", "#475569"],
    ["Entertainment", "expense", "film", "#64748B"],
    ["Health", "expense", "heart-pulse", "#059669"],
    ["Shopping", "expense", "shopping-bag", "#64748B"],
  ];

  const insertCat = db.prepare(
    `INSERT OR IGNORE INTO finance_categories (id, user_id, name, type, icon, color, is_default, created_at)
     VALUES (?, ?, ?, ?, ?, ?, 1, ?)`,
  );
  for (const [name, type, icon, color] of starterCategories) {
    insertCat.run(crypto.randomUUID(), userId, name, type, icon, color, now);
  }
}

export function seedLocalDemoWorkspace(db: DatabaseSync) {
  const existing = db
    .prepare("SELECT id FROM local_users WHERE id = ?")
    .get(LOCAL_DEMO_USER_ID) as { id: string } | undefined;

  if (existing) return;

  const now = new Date();
  const nowIso = now.toISOString();
  const today = nowIso.slice(0, 10);
  const monthPrefix = today.slice(0, 7);
  const monthStart = `${monthPrefix}-01`;
  const shiftDays = (d: number) => new Date(now.getTime() + d * 86_400_000).toISOString().slice(0, 10);

  db.exec("BEGIN IMMEDIATE");
  try {
    db.prepare(
      `INSERT INTO local_users (id, email, password_hash, full_name, created_at, updated_at)
       VALUES (?, ?, ?, 'Alex Morgan', ?, ?)`,
    ).run(LOCAL_DEMO_USER_ID, LOCAL_DEMO_EMAIL, hashPassword(LOCAL_DEMO_PASSWORD), nowIso, nowIso);

    provisionNewLocalUser(db, LOCAL_DEMO_USER_ID, "Alex Morgan", {
      isDemo: true,
      onboardingCompleted: true,
    });

    const catRow = (name: string, type: string) =>
      (
        db
          .prepare("SELECT id FROM finance_categories WHERE user_id = ? AND name = ? AND type = ?")
          .get(LOCAL_DEMO_USER_ID, name, type) as { id: string } | undefined
      )?.id ?? null;

    const catSalary = catRow("Salary", "income");
    const catFreelance = catRow("Freelance", "income");
    const catGroceries = catRow("Groceries", "expense");
    const catDining = catRow("Dining", "expense");
    const catTransport = catRow("Transport", "expense");
    const catHousing = catRow("Housing", "expense");

    const goalSaas = "11111111-1111-4000-8000-000000000001";
    const goalEmergency = "11111111-1111-4000-8000-000000000002";
    const goalFitness = "11111111-1111-4000-8000-000000000003";

    const insGoal = db.prepare(
      `INSERT INTO goals (id, user_id, title, description, horizon, category, status, progress_mode, manual_progress, target_date, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 'active', ?, 0, ?, ?, ?)`,
    );
    insGoal.run(goalSaas, LOCAL_DEMO_USER_ID, "Ship LifeTracker Portfolio", "Release production personal life management platform.", "short_term", "career", "tasks", shiftDays(28), nowIso, nowIso);
    insGoal.run(goalEmergency, LOCAL_DEMO_USER_ID, "6-Month Emergency Fund", "Maintain liquid runway in high-yield savings.", "long_term", "finance", "savings", shiftDays(180), nowIso, nowIso);
    insGoal.run(goalFitness, LOCAL_DEMO_USER_ID, "Run Half Marathon", "Complete 12-week endurance schedule.", "short_term", "health", "milestones", shiftDays(60), nowIso, nowIso);

    const insMs = db.prepare(
      `INSERT INTO goal_milestones (id, user_id, goal_id, title, due_date, is_completed, position, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    insMs.run(crypto.randomUUID(), LOCAL_DEMO_USER_ID, goalFitness, "10km Time Trial under 52m", shiftDays(-7), 1, 1000, nowIso, nowIso);
    insMs.run(crypto.randomUUID(), LOCAL_DEMO_USER_ID, goalFitness, "16km Long Run", shiftDays(14), 1, 2000, nowIso, nowIso);
    insMs.run(crypto.randomUUID(), LOCAL_DEMO_USER_ID, goalFitness, "Race Day 21.1km", shiftDays(60), 0, 3000, nowIso, nowIso);

    const projLaunch = "22222222-2222-4000-8000-000000000001";
    db.prepare(
      `INSERT INTO projects (id, user_id, name, description, color, status, due_date, created_at, updated_at)
       VALUES (?, ?, 'Q4 Launch', 'Architecture, testing, and release polish.', '#2563EB', 'active', ?, ?, ?)`,
    ).run(projLaunch, LOCAL_DEMO_USER_ID, shiftDays(20), nowIso, nowIso);

    const task1 = "66666666-6666-4000-8000-000000000001";
    const insTask = db.prepare(
      `INSERT INTO tasks (id, user_id, project_id, goal_id, title, description, status, priority, position, due_at, completed_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    insTask.run(task1, LOCAL_DEMO_USER_ID, projLaunch, goalSaas, "Finalize Q4 Launch API review", "Verify Server Actions and export headers.", "in_progress", "high", 1000, new Date(now.getTime() + 4 * 3600_000).toISOString(), null, nowIso, nowIso);
    insTask.run(crypto.randomUUID(), LOCAL_DEMO_USER_ID, null, goalEmergency, "Reconcile monthly dining budget", "Check spending pace before month end.", "todo", "medium", 2000, new Date(now.getTime() + 24 * 3600_000).toISOString(), null, nowIso, nowIso);
    insTask.run(crypto.randomUUID(), LOCAL_DEMO_USER_ID, projLaunch, goalSaas, "Ship onboarding checklist copy", "Keep first-run setup under 30 seconds.", "todo", "medium", 3000, new Date(now.getTime() + 48 * 3600_000).toISOString(), null, nowIso, nowIso);
    insTask.run(crypto.randomUUID(), LOCAL_DEMO_USER_ID, projLaunch, goalSaas, "Configure RLS policies & isolation tests", "All 28 tables covered with FORCE RLS.", "done", "urgent", 1000, new Date(now.getTime() - 24 * 3600_000).toISOString(), nowIso, nowIso, nowIso);
    insTask.run(crypto.randomUUID(), LOCAL_DEMO_USER_ID, projLaunch, goalSaas, "Verify fixed-precision currency utilities", "Zero float drift across ledger calculations.", "done", "high", 2000, new Date(now.getTime() - 48 * 3600_000).toISOString(), nowIso, nowIso, nowIso);

    const insSub = db.prepare(
      `INSERT INTO task_subtasks (id, user_id, task_id, title, is_completed, position, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    insSub.run(crypto.randomUUID(), LOCAL_DEMO_USER_ID, task1, "Audit Zod schemas", 1, 1000, nowIso, nowIso);
    insSub.run(crypto.randomUUID(), LOCAL_DEMO_USER_ID, task1, "Check CSV formula neutralization", 1, 2000, nowIso, nowIso);
    insSub.run(crypto.randomUUID(), LOCAL_DEMO_USER_ID, task1, "Run production standalone build", 0, 3000, nowIso, nowIso);

    const accChecking = "33333333-3333-4000-8000-000000000001";
    const accSavings = "33333333-3333-4000-8000-000000000002";
    const accCash = "33333333-3333-4000-8000-000000000003";

    const insAcc = db.prepare(
      `INSERT INTO finance_accounts (id, user_id, name, account_type, initial_balance, current_balance, color, is_archived, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
    );
    insAcc.run(accChecking, LOCAL_DEMO_USER_ID, "Primary Checking", "checking", "5029.50", "8450.00", "#2563EB", nowIso, nowIso);
    insAcc.run(accSavings, LOCAL_DEMO_USER_ID, "High-Yield Savings", "savings", "14200.00", "14200.00", "#059669", nowIso, nowIso);
    insAcc.run(accCash, LOCAL_DEMO_USER_ID, "Cash Wallet", "cash", "380.00", "380.00", "#475569", nowIso, nowIso);

    const insTx = db.prepare(
      `INSERT INTO transactions (id, user_id, account_id, category_id, type, amount, occurred_on, merchant, notes, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    insTx.run(crypto.randomUUID(), LOCAL_DEMO_USER_ID, accChecking, catSalary, "income", "4200.00", `${monthPrefix}-01`, "Monthly Salary", "Direct deposit", nowIso, nowIso);
    insTx.run(crypto.randomUUID(), LOCAL_DEMO_USER_ID, accChecking, catFreelance, "income", "1063.00", `${monthPrefix}-10`, "Design Advisory Retainer", "Client invoice", nowIso, nowIso);
    insTx.run(crypto.randomUUID(), LOCAL_DEMO_USER_ID, accChecking, catHousing, "expense", "863.50", `${monthPrefix}-02`, "Apartment Rent Share", "Monthly housing", nowIso, nowIso);
    insTx.run(crypto.randomUUID(), LOCAL_DEMO_USER_ID, accChecking, catGroceries, "expense", "432.00", `${monthPrefix}-06`, "Whole Foods Market", "Weekly groceries", nowIso, nowIso);
    insTx.run(crypto.randomUUID(), LOCAL_DEMO_USER_ID, accChecking, catDining, "expense", "412.00", `${monthPrefix}-14`, "Local Bistro & Coffee", "Dining out", nowIso, nowIso);
    insTx.run(crypto.randomUUID(), LOCAL_DEMO_USER_ID, accChecking, catTransport, "expense", "135.00", `${monthPrefix}-15`, "Metro Transit Pass", "Monthly commute", nowIso, nowIso);

    const insBudget = db.prepare(
      `INSERT INTO budgets (id, user_id, category_id, month_date, limit_amount, alert_threshold_pct, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 80, ?, ?)`,
    );
    if (catGroceries) insBudget.run(crypto.randomUUID(), LOCAL_DEMO_USER_ID, catGroceries, monthStart, "600.00", nowIso, nowIso);
    if (catDining) insBudget.run(crypto.randomUUID(), LOCAL_DEMO_USER_ID, catDining, monthStart, "450.00", nowIso, nowIso);
    if (catTransport) insBudget.run(crypto.randomUUID(), LOCAL_DEMO_USER_ID, catTransport, monthStart, "300.00", nowIso, nowIso);

    db.prepare(
      `INSERT INTO savings_goals (id, user_id, goal_id, account_id, name, target_amount, current_amount, target_date, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'Emergency Fund', '18000.00', '14200.00', ?, 'active', ?, ?)`,
    ).run(crypto.randomUUID(), LOCAL_DEMO_USER_ID, goalEmergency, accSavings, shiftDays(180), nowIso, nowIso);

    db.prepare(
      `INSERT INTO notifications (id, user_id, category, title, body, action_url, dedupe_key, created_at)
       VALUES (?, ?, 'budget_alert', 'Dining budget nearing limit', 'Monthly spending reached 91.6% of your $450.00 limit.', '/finance', ?, ?)`,
    ).run(crypto.randomUUID(), LOCAL_DEMO_USER_ID, `demo:dining:${monthPrefix}`, nowIso);

    const routineMorning = "44444444-4444-4000-8000-000000000001";
    db.prepare(
      `INSERT INTO routines (id, user_id, name, time_of_day, description, position, created_at, updated_at)
       VALUES (?, ?, 'Morning Routine', 'morning', 'High-energy start before noon.', 0, ?, ?)`,
    ).run(routineMorning, LOCAL_DEMO_USER_ID, nowIso, nowIso);

    const habitRun = "55555555-5555-4000-8000-000000000001";
    const habitDeep = "55555555-5555-4000-8000-000000000002";
    const habitRead = "55555555-5555-4000-8000-000000000003";

    const insHabit = db.prepare(
      `INSERT INTO habits (id, user_id, routine_id, goal_id, name, category, frequency_type, target_per_period, scheduled_days, grace_days_per_week, reminder_time, is_archived, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 'daily', 1, '[1,2,3,4,5,6,7]', 1, ?, 0, ?, ?)`,
    );
    insHabit.run(habitRun, LOCAL_DEMO_USER_ID, routineMorning, goalFitness, "Morning Run 5km", "health", "07:00:00", nowIso, nowIso);
    insHabit.run(habitDeep, LOCAL_DEMO_USER_ID, routineMorning, goalSaas, "Deep Work 90m", "productivity", "09:30:00", nowIso, nowIso);
    insHabit.run(habitRead, LOCAL_DEMO_USER_ID, null, null, "Read 20 Pages", "learning", "21:30:00", nowIso, nowIso);

    const insLog = db.prepare(
      `INSERT OR IGNORE INTO habit_logs (id, user_id, habit_id, log_date, status, completed_count, note, created_at)
       VALUES (?, ?, ?, ?, ?, 1, '', ?)`,
    );
    for (let d = 0; d < 24; d += 1) {
      const dateStr = shiftDays(-d);
      if (d % 9 !== 4) insLog.run(crypto.randomUUID(), LOCAL_DEMO_USER_ID, habitRun, dateStr, "completed", nowIso);
      if (d % 11 !== 6) insLog.run(crypto.randomUUID(), LOCAL_DEMO_USER_ID, habitDeep, dateStr, "completed", nowIso);
      if (d > 0 && d % 7 !== 3) insLog.run(crypto.randomUUID(), LOCAL_DEMO_USER_ID, habitRead, dateStr, d % 10 === 2 ? "partial" : "completed", nowIso);
    }

    const insEv = db.prepare(
      `INSERT INTO calendar_events (id, user_id, title, description, location, category, color, starts_at, ends_at, is_all_day, is_cancelled, created_at, updated_at)
       VALUES (?, ?, ?, '', ?, ?, ?, ?, ?, 0, 0, ?, ?)`,
    );
    insEv.run(crypto.randomUUID(), LOCAL_DEMO_USER_ID, "Design System Review", "Studio", "work", "#2563EB", `${today}T10:00:00.000Z`, `${today}T11:00:00.000Z`, nowIso, nowIso);
    insEv.run(crypto.randomUUID(), LOCAL_DEMO_USER_ID, "Deep Work Block", "Home Office", "work", "#2563EB", `${today}T14:00:00.000Z`, `${today}T16:00:00.000Z`, nowIso, nowIso);
    insEv.run(crypto.randomUUID(), LOCAL_DEMO_USER_ID, "Evening Strength Session", "Gym", "health", "#059669", `${shiftDays(1)}T18:00:00.000Z`, `${shiftDays(1)}T19:00:00.000Z`, nowIso, nowIso);

    db.prepare(
      `INSERT INTO ai_daily_insights (id, user_id, insight_date, factual_summary, narrative, suggestions, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      crypto.randomUUID(),
      LOCAL_DEMO_USER_ID,
      today,
      JSON.stringify({
        openTasksCount: 3,
        monthlySpending: "$1,842.50",
        diningPctUsed: 91.6,
        habitConsistency30dPct: 89,
      }),
      "Dining spending is at 91.6% of your $450.00 monthly cap while 3 tasks remain open for Q4 Launch.",
      JSON.stringify([
        "Block 45 minutes before noon to finish Finalize Q4 Launch API review.",
        "Keep remaining dining spend under $38.00 this month to stay within budget.",
      ]),
      nowIso,
    );

    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}

const globalForSqlite = globalThis as unknown as {
  __lifeTrackerLocalDb?: DatabaseSync;
};

export function createSqliteDatabase(dbPath: string): DatabaseSync {
  if (dbPath !== ":memory:") {
    const dir = path.dirname(dbPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }
  const db = new DatabaseSync(dbPath);
  if (dbPath !== ":memory:") {
    db.exec("PRAGMA journal_mode = WAL;");
  }
  db.exec(LOCAL_SQLITE_SCHEMA);
  seedLocalDemoWorkspace(db);
  return db;
}

export function getLocalDatabase(): DatabaseSync {
  if (!globalForSqlite.__lifeTrackerLocalDb) {
    const dbPath =
      process.env.LOCAL_DB_PATH || path.join(process.cwd(), ".data", "lifetracker.db");
    globalForSqlite.__lifeTrackerLocalDb = createSqliteDatabase(dbPath);
  }
  return globalForSqlite.__lifeTrackerLocalDb;
}
