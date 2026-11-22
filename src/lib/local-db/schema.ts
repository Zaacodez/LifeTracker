import "server-only";

export const ALLOWED_LOCAL_TABLES = new Set([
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
]);

export const JSON_COLUMNS = new Set([
  "notification_prefs",
  "config",
  "recurrence_rule",
  "scheduled_days",
  "grounded_data",
  "payload",
  "factual_summary",
  "suggestions",
]);

export const BOOLEAN_COLUMNS = new Set([
  "onboarding_completed",
  "is_demo",
  "is_visible",
  "is_completed",
  "is_archived",
  "is_default",
  "auto_post",
  "is_active",
  "is_all_day",
  "is_cancelled",
]);

export const LOCAL_SQLITE_SCHEMA = `
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS local_users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  full_name TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS profiles (
  id TEXT PRIMARY KEY REFERENCES local_users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL DEFAULT '',
  avatar_url TEXT NULL,
  timezone TEXT NOT NULL DEFAULT 'UTC',
  locale TEXT NOT NULL DEFAULT 'en-US',
  currency TEXT NOT NULL DEFAULT 'USD',
  theme TEXT NOT NULL DEFAULT 'light' CHECK (theme IN ('light', 'dark', 'system')),
  week_starts_on INTEGER NOT NULL DEFAULT 1 CHECK (week_starts_on IN (0, 1)),
  onboarding_completed INTEGER NOT NULL DEFAULT 0,
  is_demo INTEGER NOT NULL DEFAULT 0,
  notification_prefs TEXT NOT NULL DEFAULT '{"budget_alerts":true,"task_reminders":true,"habit_reminders":true,"daily_ai_brief":true}',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS dashboard_layouts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES local_users(id) ON DELETE CASCADE,
  widget_key TEXT NOT NULL CHECK (widget_key IN (
    'kpi_summary','today_tasks','today_habits','upcoming_schedule','finance_pulse','goal_progress','ai_daily_brief'
  )),
  position INTEGER NOT NULL DEFAULT 0,
  is_visible INTEGER NOT NULL DEFAULT 1,
  config TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (user_id, widget_key)
);

CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES local_users(id) ON DELETE CASCADE,
  category TEXT NOT NULL CHECK (category IN ('budget_alert','task_due','habit_reminder','goal_milestone','system')),
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  action_url TEXT NULL,
  dedupe_key TEXT NULL,
  read_at TEXT NULL,
  created_at TEXT NOT NULL,
  UNIQUE (user_id, dedupe_key)
);

CREATE TABLE IF NOT EXISTS goals (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES local_users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  horizon TEXT NOT NULL CHECK (horizon IN ('short_term','long_term')),
  category TEXT NOT NULL DEFAULT 'personal' CHECK (category IN ('career','finance','health','learning','personal','other')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','paused','completed','archived')),
  progress_mode TEXT NOT NULL DEFAULT 'milestones' CHECK (progress_mode IN ('manual','milestones','tasks','savings')),
  manual_progress INTEGER NOT NULL DEFAULT 0 CHECK (manual_progress BETWEEN 0 AND 100),
  target_date TEXT NULL,
  completed_at TEXT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS goal_milestones (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES local_users(id) ON DELETE CASCADE,
  goal_id TEXT NOT NULL REFERENCES goals(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  due_date TEXT NULL,
  is_completed INTEGER NOT NULL DEFAULT 0,
  completed_at TEXT NULL,
  position REAL NOT NULL DEFAULT 1000,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS projects (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES local_users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  color TEXT NOT NULL DEFAULT '#2563EB',
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','completed','archived')),
  due_date TEXT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS tasks (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES local_users(id) ON DELETE CASCADE,
  project_id TEXT NULL REFERENCES projects(id) ON DELETE SET NULL,
  goal_id TEXT NULL REFERENCES goals(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'todo' CHECK (status IN ('todo','in_progress','blocked','done','archived')),
  priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low','medium','high','urgent')),
  position REAL NOT NULL DEFAULT 1000,
  due_at TEXT NULL,
  scheduled_start_at TEXT NULL,
  scheduled_end_at TEXT NULL,
  estimated_minutes INTEGER NULL,
  recurrence_rule TEXT NULL,
  parent_recurring_task_id TEXT NULL REFERENCES tasks(id) ON DELETE SET NULL,
  completed_at TEXT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS task_subtasks (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES local_users(id) ON DELETE CASCADE,
  task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  is_completed INTEGER NOT NULL DEFAULT 0,
  position REAL NOT NULL DEFAULT 1000,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS tags (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES local_users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  color TEXT NOT NULL DEFAULT '#475569',
  created_at TEXT NOT NULL,
  UNIQUE (user_id, name COLLATE NOCASE)
);

CREATE TABLE IF NOT EXISTS task_tags (
  task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  tag_id TEXT NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES local_users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  PRIMARY KEY (task_id, tag_id)
);

CREATE TABLE IF NOT EXISTS task_dependencies (
  task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  depends_on_task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES local_users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  PRIMARY KEY (task_id, depends_on_task_id),
  CHECK (task_id <> depends_on_task_id)
);

CREATE TABLE IF NOT EXISTS time_entries (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES local_users(id) ON DELETE CASCADE,
  task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  started_at TEXT NOT NULL,
  ended_at TEXT NULL,
  duration_seconds INTEGER NULL,
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_time_entries_one_active_per_user
  ON time_entries(user_id) WHERE ended_at IS NULL;

CREATE TABLE IF NOT EXISTS finance_accounts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES local_users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  account_type TEXT NOT NULL CHECK (account_type IN ('checking','savings','cash','credit_card','investment','other')),
  initial_balance TEXT NOT NULL DEFAULT '0.00',
  current_balance TEXT NOT NULL DEFAULT '0.00',
  color TEXT NOT NULL DEFAULT '#2563EB',
  is_archived INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS finance_categories (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES local_users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('income','expense')),
  icon TEXT NOT NULL DEFAULT 'tag',
  color TEXT NOT NULL DEFAULT '#475569',
  is_default INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  UNIQUE (user_id, type, name)
);

CREATE TABLE IF NOT EXISTS recurring_transactions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES local_users(id) ON DELETE CASCADE,
  account_id TEXT NOT NULL REFERENCES finance_accounts(id) ON DELETE RESTRICT,
  category_id TEXT NULL REFERENCES finance_categories(id) ON DELETE SET NULL,
  type TEXT NOT NULL CHECK (type IN ('income','expense')),
  amount TEXT NOT NULL,
  merchant_or_title TEXT NOT NULL,
  frequency TEXT NOT NULL CHECK (frequency IN ('weekly','biweekly','monthly','quarterly','yearly')),
  next_run_date TEXT NOT NULL,
  auto_post INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS savings_goals (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES local_users(id) ON DELETE CASCADE,
  goal_id TEXT NULL REFERENCES goals(id) ON DELETE SET NULL,
  account_id TEXT NULL REFERENCES finance_accounts(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  target_amount TEXT NOT NULL,
  current_amount TEXT NOT NULL DEFAULT '0.00',
  target_date TEXT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','completed','archived')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS debts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES local_users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  lender TEXT NOT NULL DEFAULT '',
  principal_amount TEXT NOT NULL,
  remaining_amount TEXT NOT NULL,
  interest_rate_apr TEXT NOT NULL DEFAULT '0.00',
  minimum_payment TEXT NOT NULL DEFAULT '0.00',
  due_day_of_month INTEGER NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','paid_off')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS transactions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES local_users(id) ON DELETE CASCADE,
  account_id TEXT NOT NULL REFERENCES finance_accounts(id) ON DELETE RESTRICT,
  category_id TEXT NULL REFERENCES finance_categories(id) ON DELETE SET NULL,
  recurring_id TEXT NULL REFERENCES recurring_transactions(id) ON DELETE SET NULL,
  savings_goal_id TEXT NULL REFERENCES savings_goals(id) ON DELETE SET NULL,
  debt_id TEXT NULL REFERENCES debts(id) ON DELETE SET NULL,
  type TEXT NOT NULL CHECK (type IN ('income','expense','transfer')),
  transfer_direction TEXT NULL CHECK (transfer_direction IN ('in','out')),
  transfer_pair_id TEXT NULL REFERENCES transactions(id) ON DELETE CASCADE,
  amount TEXT NOT NULL,
  occurred_on TEXT NOT NULL,
  merchant TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  receipt_path TEXT NULL,
  idempotency_key TEXT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (user_id, idempotency_key)
);

CREATE TABLE IF NOT EXISTS budgets (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES local_users(id) ON DELETE CASCADE,
  category_id TEXT NOT NULL REFERENCES finance_categories(id) ON DELETE CASCADE,
  month_date TEXT NOT NULL,
  limit_amount TEXT NOT NULL,
  alert_threshold_pct INTEGER NOT NULL DEFAULT 80,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (user_id, category_id, month_date)
);

CREATE TABLE IF NOT EXISTS routines (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES local_users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  time_of_day TEXT NOT NULL DEFAULT 'morning' CHECK (time_of_day IN ('morning','afternoon','evening','anytime')),
  description TEXT NOT NULL DEFAULT '',
  position INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS habits (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES local_users(id) ON DELETE CASCADE,
  routine_id TEXT NULL REFERENCES routines(id) ON DELETE SET NULL,
  goal_id TEXT NULL REFERENCES goals(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'health',
  frequency_type TEXT NOT NULL DEFAULT 'daily' CHECK (frequency_type IN ('daily','weekly_target','custom_days')),
  target_per_period INTEGER NOT NULL DEFAULT 1,
  scheduled_days TEXT NOT NULL DEFAULT '[1,2,3,4,5,6,7]',
  grace_days_per_week INTEGER NOT NULL DEFAULT 1,
  reminder_time TEXT NULL,
  is_archived INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS habit_logs (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES local_users(id) ON DELETE CASCADE,
  habit_id TEXT NOT NULL REFERENCES habits(id) ON DELETE CASCADE,
  log_date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('completed','partial','skipped_grace')),
  completed_count INTEGER NOT NULL DEFAULT 1,
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  UNIQUE (habit_id, log_date)
);

CREATE TABLE IF NOT EXISTS calendar_events (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES local_users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'personal',
  color TEXT NOT NULL DEFAULT '#2563EB',
  starts_at TEXT NOT NULL,
  ends_at TEXT NOT NULL,
  is_all_day INTEGER NOT NULL DEFAULT 0,
  recurrence_rule TEXT NULL,
  parent_event_id TEXT NULL REFERENCES calendar_events(id) ON DELETE CASCADE,
  original_start_at TEXT NULL,
  is_cancelled INTEGER NOT NULL DEFAULT 0,
  reminder_minutes_before INTEGER NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS ai_conversations (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES local_users(id) ON DELETE CASCADE,
  title TEXT NOT NULL DEFAULT 'New Conversation',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS ai_messages (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES local_users(id) ON DELETE CASCADE,
  conversation_id TEXT NOT NULL REFERENCES ai_conversations(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user','assistant','system')),
  content TEXT NOT NULL,
  grounded_data TEXT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS ai_action_proposals (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES local_users(id) ON DELETE CASCADE,
  conversation_id TEXT NOT NULL REFERENCES ai_conversations(id) ON DELETE CASCADE,
  message_id TEXT NULL REFERENCES ai_messages(id) ON DELETE SET NULL,
  action_type TEXT NOT NULL CHECK (action_type IN ('create_task','create_calendar_event','create_habit','upsert_budget')),
  summary TEXT NOT NULL,
  payload TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','confirmed','rejected','expired')),
  expires_at TEXT NOT NULL,
  resolved_at TEXT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS ai_daily_insights (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES local_users(id) ON DELETE CASCADE,
  insight_date TEXT NOT NULL,
  factual_summary TEXT NOT NULL,
  narrative TEXT NOT NULL,
  suggestions TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE (user_id, insight_date)
);

CREATE TABLE IF NOT EXISTS ai_usage_logs (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES local_users(id) ON DELETE CASCADE,
  usage_date TEXT NOT NULL,
  request_count INTEGER NOT NULL DEFAULT 0,
  input_tokens INTEGER NOT NULL DEFAULT 0,
  output_tokens INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  UNIQUE (user_id, usage_date)
);
`;
