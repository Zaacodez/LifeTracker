# Database Schema Specification: LifeTracker

**Database Engine:** PostgreSQL 15+ (via Supabase)  
**Access Layer:** `@supabase/supabase-js` (`@supabase/ssr`) + `SECURITY INVOKER` RPCs + Row Level Security (RLS)

---

## 1. Global Schema Conventions

1. **Primary Keys:** Every table uses `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`.
2. **Ownership & Cascade:** Every user-owned table stores `user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE` so account deletion cleanly purges all tenant data.
3. **Timestamps:** Every table includes `created_at TIMESTAMPTZ NOT NULL DEFAULT now()` and `updated_at TIMESTAMPTZ NOT NULL DEFAULT now()`, maintained by a shared `set_updated_at()` `BEFORE UPDATE` trigger.
4. **Timezone & Temporal Types:**
   - **Instants / Exact Times:** `TIMESTAMPTZ` (e.g., `calendar_events.starts_at`, `tasks.due_at`, `time_entries.started_at`).
   - **Local Calendar Facts:** `DATE` (e.g., `habit_logs.log_date`, `transactions.occurred_on`, `budgets.month_date`) anchored to the user's `profiles.timezone` so midnight boundaries never drift across timezones.
5. **Fixed-Precision Money:** All monetary figures use `NUMERIC(15,2)`. Transaction amounts are strictly positive (`CHECK (amount > 0)`) with direction encoded by `type` / `transfer_direction`; wallet balances allow signed values (`NUMERIC(15,2)`) for credit accounts.
6. **Safe Deletion Rules:**
   - Deleting a `goal` or `project` sets child references (`tasks.goal_id`, `tasks.project_id`, `habits.goal_id`, `savings_goals.goal_id`) via `ON DELETE SET NULL` so work records are never silently destroyed.
   - `finance_accounts` with transaction history are archived (`is_archived = true`) rather than hard-deleted (`ON DELETE RESTRICT` on `transactions.account_id`).
7. **RLS Performance Standard:** Every policy wraps `auth.uid()` inside `(select auth.uid())` so PostgreSQL evaluates it once per statement (`initPlan`) rather than per row. All user tables enable **both** `ENABLE ROW LEVEL SECURITY` and `FORCE ROW LEVEL SECURITY`.

---

## 2. Entity-Relationship Overview

```mermaid
erDiagram
  AUTH_USERS ||--|| PROFILES : "1:1"
  AUTH_USERS ||--o{ DASHBOARD_LAYOUTS : owns
  AUTH_USERS ||--o{ NOTIFICATIONS : receives

  GOALS ||--o{ GOAL_MILESTONES : contains
  GOALS ||--o{ TASKS : "aligns (SET NULL)"
  GOALS ||--o{ HABITS : "aligns (SET NULL)"
  GOALS ||--o{ SAVINGS_GOALS : "funds (SET NULL)"

  PROJECTS ||--o{ TASKS : groups
  TASKS ||--o{ TASK_SUBTASKS : breaks_down
  TASKS ||--o{ TASK_TAGS : tagged
  TAGS ||--o{ TASK_TAGS : tags
  TASKS ||--o{ TASK_DEPENDENCIES : blocks_or_depends
  TASKS ||--o{ TIME_ENTRIES : tracks

  FINANCE_ACCOUNTS ||--o{ TRANSACTIONS : holds
  FINANCE_CATEGORIES ||--o{ TRANSACTIONS : classifies
  FINANCE_CATEGORIES ||--o{ BUDGETS : caps
  FINANCE_ACCOUNTS ||--o{ SAVINGS_GOALS : backs
  RECURRING_TRANSACTIONS ||--o{ TRANSACTIONS : generates

  ROUTINES ||--o{ HABITS : groups
  HABITS ||--o{ HABIT_LOGS : records

  CALENDAR_EVENTS ||--o{ CALENDAR_EVENTS : "exception_for"

  AI_CONVERSATIONS ||--o{ AI_MESSAGES : stores
  AI_CONVERSATIONS ||--o{ AI_ACTION_PROPOSALS : proposes
```

---

## 3. Complete Table Specifications (28 Tables)

### 3.1 Core & User System (3 Tables)

#### `profiles`
Stores user preferences and localization; `id` mirrors `auth.users.id`.
| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `UUID` | `PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE` | Matches `auth.uid()` |
| `full_name` | `TEXT` | `NOT NULL DEFAULT ''` | Display name |
| `avatar_url` | `TEXT` | `NULL` | Storage path in `avatars` bucket |
| `timezone` | `TEXT` | `NOT NULL DEFAULT 'UTC'` | Valid IANA timezone |
| `locale` | `TEXT` | `NOT NULL DEFAULT 'en-US'` | Formatting locale |
| `currency` | `CHAR(3)` | `NOT NULL DEFAULT 'USD'` | ISO 4217 base currency |
| `theme` | `TEXT` | `NOT NULL DEFAULT 'light' CHECK (theme IN ('light','dark','system'))` | Default light UI |
| `week_starts_on` | `SMALLINT` | `NOT NULL DEFAULT 1 CHECK (week_starts_on IN (0,1))` | 0=Sun, 1=Mon |
| `onboarding_completed` | `BOOLEAN` | `NOT NULL DEFAULT false` | Gates initial onboarding |
| `is_demo` | `BOOLEAN` | `NOT NULL DEFAULT false` | Portfolio demo account flag |
| `notification_prefs` | `JSONB` | `NOT NULL DEFAULT '{"budget_alerts":true,"task_reminders":true,"habit_reminders":true,"daily_ai_brief":true}'` | User alert toggles |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` | |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` | |

#### `dashboard_layouts`
Stores per-user widget order and visibility.
| Column | Type | Constraints |
|---|---|---|
| `id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` |
| `user_id` | `UUID` | `NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE` |
| `widget_key` | `TEXT` | `NOT NULL CHECK (widget_key IN ('kpi_summary','today_tasks','today_habits','upcoming_schedule','finance_pulse','goal_progress','ai_daily_brief'))` |
| `position` | `SMALLINT` | `NOT NULL DEFAULT 0` |
| `is_visible` | `BOOLEAN` | `NOT NULL DEFAULT true` |
| `config` | `JSONB` | `NOT NULL DEFAULT '{}'` |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` |

- **Constraints & Indexes:** `UNIQUE (user_id, widget_key)`, `INDEX idx_dashboard_layouts_user_pos ON dashboard_layouts(user_id, position)`.

#### `notifications`
In-app notification inbox for budget thresholds, reminders, and overdue alerts.
| Column | Type | Constraints |
|---|---|---|
| `id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` |
| `user_id` | `UUID` | `NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE` |
| `category` | `TEXT` | `NOT NULL CHECK (category IN ('budget_alert','task_due','habit_reminder','goal_milestone','system'))` |
| `title` | `TEXT` | `NOT NULL` |
| `body` | `TEXT` | `NOT NULL` |
| `action_url` | `TEXT` | `NULL` |
| `dedupe_key` | `TEXT` | `NULL` |
| `read_at` | `TIMESTAMPTZ` | `NULL` |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` |

- **Constraints & Indexes:** `UNIQUE (user_id, dedupe_key)` (prevents duplicate monthly budget alert spam), `INDEX idx_notifications_unread ON notifications(user_id, created_at DESC) WHERE read_at IS NULL`.

---

### 3.2 Goals & Life Planning (2 Tables)

#### `goals`
| Column | Type | Constraints |
|---|---|---|
| `id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` |
| `user_id` | `UUID` | `NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE` |
| `title` | `TEXT` | `NOT NULL CHECK (char_length(title) BETWEEN 1 AND 160)` |
| `description` | `TEXT` | `NOT NULL DEFAULT ''` |
| `notes` | `TEXT` | `NOT NULL DEFAULT ''` |
| `horizon` | `TEXT` | `NOT NULL CHECK (horizon IN ('short_term','long_term'))` |
| `category` | `TEXT` | `NOT NULL DEFAULT 'personal' CHECK (category IN ('career','finance','health','learning','personal','other'))` |
| `status` | `TEXT` | `NOT NULL DEFAULT 'active' CHECK (status IN ('active','paused','completed','archived'))` |
| `progress_mode` | `TEXT` | `NOT NULL DEFAULT 'milestones' CHECK (progress_mode IN ('manual','milestones','tasks','savings'))` |
| `manual_progress` | `SMALLINT` | `NOT NULL DEFAULT 0 CHECK (manual_progress BETWEEN 0 AND 100)` |
| `target_date` | `DATE` | `NULL` |
| `completed_at` | `TIMESTAMPTZ` | `NULL` |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` |

- **Indexes:** `INDEX idx_goals_user_status ON goals(user_id, status, target_date)`.

#### `goal_milestones`
| Column | Type | Constraints |
|---|---|---|
| `id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` |
| `user_id` | `UUID` | `NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE` |
| `goal_id` | `UUID` | `NOT NULL REFERENCES goals(id) ON DELETE CASCADE` |
| `title` | `TEXT` | `NOT NULL` |
| `due_date` | `DATE` | `NULL` |
| `is_completed` | `BOOLEAN` | `NOT NULL DEFAULT false` |
| `completed_at` | `TIMESTAMPTZ` | `NULL` |
| `position` | `DOUBLE PRECISION` | `NOT NULL DEFAULT 1000` |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` |

- **Indexes:** `INDEX idx_goal_milestones_goal ON goal_milestones(goal_id, position)`.

---

### 3.3 Tasks & Productivity (7 Tables)

#### `projects`
| Column | Type | Constraints |
|---|---|---|
| `id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` |
| `user_id` | `UUID` | `NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE` |
| `name` | `TEXT` | `NOT NULL CHECK (char_length(name) BETWEEN 1 AND 100)` |
| `description` | `TEXT` | `NOT NULL DEFAULT ''` |
| `color` | `TEXT` | `NOT NULL DEFAULT '#2563EB'` |
| `status` | `TEXT` | `NOT NULL DEFAULT 'active' CHECK (status IN ('active','completed','archived'))` |
| `due_date` | `DATE` | `NULL` |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` |

- **Indexes:** `INDEX idx_projects_user_status ON projects(user_id, status)`.

#### `tasks`
| Column | Type | Constraints |
|---|---|---|
| `id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` |
| `user_id` | `UUID` | `NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE` |
| `project_id` | `UUID` | `NULL REFERENCES projects(id) ON DELETE SET NULL` |
| `goal_id` | `UUID` | `NULL REFERENCES goals(id) ON DELETE SET NULL` |
| `title` | `TEXT` | `NOT NULL CHECK (char_length(title) BETWEEN 1 AND 240)` |
| `description` | `TEXT` | `NOT NULL DEFAULT ''` |
| `status` | `TEXT` | `NOT NULL DEFAULT 'todo' CHECK (status IN ('todo','in_progress','blocked','done','archived'))` |
| `priority` | `TEXT` | `NOT NULL DEFAULT 'medium' CHECK (priority IN ('low','medium','high','urgent'))` |
| `position` | `DOUBLE PRECISION` | `NOT NULL DEFAULT 1000` |
| `due_at` | `TIMESTAMPTZ` | `NULL` |
| `scheduled_start_at` | `TIMESTAMPTZ` | `NULL` |
| `scheduled_end_at` | `TIMESTAMPTZ` | `NULL` |
| `estimated_minutes` | `INTEGER` | `NULL CHECK (estimated_minutes IS NULL OR estimated_minutes > 0)` |
| `recurrence_rule` | `JSONB` | `NULL` |
| `parent_recurring_task_id` | `UUID` | `NULL REFERENCES tasks(id) ON DELETE SET NULL` |
| `completed_at` | `TIMESTAMPTZ` | `NULL` |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` |

- **Check Constraints:** `CHECK (scheduled_end_at IS NULL OR (scheduled_start_at IS NOT NULL AND scheduled_end_at > scheduled_start_at))`.
- **Indexes:**
  - `INDEX idx_tasks_user_status_pos ON tasks(user_id, status, position)`
  - `INDEX idx_tasks_user_due ON tasks(user_id, due_at) WHERE status <> 'archived'`
  - `INDEX idx_tasks_user_scheduled ON tasks(user_id, scheduled_start_at) WHERE scheduled_start_at IS NOT NULL`
  - `INDEX idx_tasks_project ON tasks(project_id)`
  - `INDEX idx_tasks_goal ON tasks(goal_id)`

#### `task_subtasks`
| Column | Type | Constraints |
|---|---|---|
| `id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` |
| `user_id` | `UUID` | `NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE` |
| `task_id` | `UUID` | `NOT NULL REFERENCES tasks(id) ON DELETE CASCADE` |
| `title` | `TEXT` | `NOT NULL` |
| `is_completed` | `BOOLEAN` | `NOT NULL DEFAULT false` |
| `position` | `DOUBLE PRECISION` | `NOT NULL DEFAULT 1000` |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` |

- **Indexes:** `INDEX idx_subtasks_task ON task_subtasks(task_id, position)`.

#### `tags` & `task_tags`
- `tags`: `id`, `user_id`, `name TEXT NOT NULL`, `color TEXT NOT NULL DEFAULT '#475569'`, `created_at`; `UNIQUE (user_id, lower(name))` via functional index.
- `task_tags`: `task_id UUID NOT NULL REFERENCES tasks(id) ON DELETE CASCADE`, `tag_id UUID NOT NULL REFERENCES tags(id) ON DELETE CASCADE`, `user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE`, `PRIMARY KEY (task_id, tag_id)`.

#### `task_dependencies`
| Column | Type | Constraints |
|---|---|---|
| `task_id` | `UUID` | `NOT NULL REFERENCES tasks(id) ON DELETE CASCADE` |
| `depends_on_task_id` | `UUID` | `NOT NULL REFERENCES tasks(id) ON DELETE CASCADE` |
| `user_id` | `UUID` | `NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE` |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` |

- **Constraints:** `PRIMARY KEY (task_id, depends_on_task_id)`, `CHECK (task_id <> depends_on_task_id)`.

#### `time_entries`
| Column | Type | Constraints |
|---|---|---|
| `id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` |
| `user_id` | `UUID` | `NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE` |
| `task_id` | `UUID` | `NOT NULL REFERENCES tasks(id) ON DELETE CASCADE` |
| `started_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` |
| `ended_at` | `TIMESTAMPTZ` | `NULL` |
| `duration_seconds` | `INTEGER` | `NULL CHECK (duration_seconds IS NULL OR duration_seconds >= 0)` |
| `notes` | `TEXT` | `NOT NULL DEFAULT ''` |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` |

- **Check & Partial Unique Index:**
  - `CHECK (ended_at IS NULL OR ended_at >= started_at)`
  - `CREATE UNIQUE INDEX idx_time_entries_one_active_per_user ON time_entries(user_id) WHERE ended_at IS NULL;` (guarantees at most one running timer per user at the database layer).
  - `INDEX idx_time_entries_task ON time_entries(task_id, started_at DESC)`

---

### 3.4 Personal Finance Management (7 Tables)

#### `finance_accounts`
| Column | Type | Constraints |
|---|---|---|
| `id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` |
| `user_id` | `UUID` | `NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE` |
| `name` | `TEXT` | `NOT NULL CHECK (char_length(name) BETWEEN 1 AND 80)` |
| `account_type` | `TEXT` | `NOT NULL CHECK (account_type IN ('checking','savings','cash','credit_card','investment','other'))` |
| `initial_balance` | `NUMERIC(15,2)` | `NOT NULL DEFAULT 0.00` |
| `current_balance` | `NUMERIC(15,2)` | `NOT NULL DEFAULT 0.00` |
| `color` | `TEXT` | `NOT NULL DEFAULT '#2563EB'` |
| `is_archived` | `BOOLEAN` | `NOT NULL DEFAULT false` |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` |

- **Indexes:** `INDEX idx_finance_accounts_user ON finance_accounts(user_id, is_archived)`.

#### `finance_categories`
| Column | Type | Constraints |
|---|---|---|
| `id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` |
| `user_id` | `UUID` | `NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE` |
| `name` | `TEXT` | `NOT NULL` |
| `type` | `TEXT` | `NOT NULL CHECK (type IN ('income','expense'))` |
| `icon` | `TEXT` | `NOT NULL DEFAULT 'tag'` |
| `color` | `TEXT` | `NOT NULL DEFAULT '#475569'` |
| `is_default` | `BOOLEAN` | `NOT NULL DEFAULT false` |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` |

- **Constraints:** `UNIQUE (user_id, type, name)`.

#### `recurring_transactions`
| Column | Type | Constraints |
|---|---|---|
| `id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` |
| `user_id` | `UUID` | `NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE` |
| `account_id` | `UUID` | `NOT NULL REFERENCES finance_accounts(id) ON DELETE RESTRICT` |
| `category_id` | `UUID` | `NULL REFERENCES finance_categories(id) ON DELETE SET NULL` |
| `type` | `TEXT` | `NOT NULL CHECK (type IN ('income','expense'))` |
| `amount` | `NUMERIC(15,2)` | `NOT NULL CHECK (amount > 0)` |
| `merchant_or_title` | `TEXT` | `NOT NULL` |
| `frequency` | `TEXT` | `NOT NULL CHECK (frequency IN ('weekly','biweekly','monthly','quarterly','yearly'))` |
| `next_run_date` | `DATE` | `NOT NULL` |
| `auto_post` | `BOOLEAN` | `NOT NULL DEFAULT false` |
| `is_active` | `BOOLEAN` | `NOT NULL DEFAULT true` |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` |

- **Indexes:** `INDEX idx_recurring_tx_due ON recurring_transactions(user_id, next_run_date) WHERE is_active = true`.

#### `savings_goals`
| Column | Type | Constraints |
|---|---|---|
| `id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` |
| `user_id` | `UUID` | `NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE` |
| `goal_id` | `UUID` | `NULL REFERENCES goals(id) ON DELETE SET NULL` |
| `account_id` | `UUID` | `NULL REFERENCES finance_accounts(id) ON DELETE SET NULL` |
| `name` | `TEXT` | `NOT NULL` |
| `target_amount` | `NUMERIC(15,2)` | `NOT NULL CHECK (target_amount > 0)` |
| `current_amount` | `NUMERIC(15,2)` | `NOT NULL DEFAULT 0.00 CHECK (current_amount >= 0)` |
| `target_date` | `DATE` | `NULL` |
| `status` | `TEXT` | `NOT NULL DEFAULT 'active' CHECK (status IN ('active','completed','archived'))` |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` |

#### `debts`
| Column | Type | Constraints |
|---|---|---|
| `id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` |
| `user_id` | `UUID` | `NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE` |
| `name` | `TEXT` | `NOT NULL` |
| `lender` | `TEXT` | `NOT NULL DEFAULT ''` |
| `principal_amount` | `NUMERIC(15,2)` | `NOT NULL CHECK (principal_amount > 0)` |
| `remaining_amount` | `NUMERIC(15,2)` | `NOT NULL CHECK (remaining_amount >= 0)` |
| `interest_rate_apr` | `NUMERIC(5,2)` | `NOT NULL DEFAULT 0.00 CHECK (interest_rate_apr >= 0)` |
| `minimum_payment` | `NUMERIC(15,2)` | `NOT NULL DEFAULT 0.00 CHECK (minimum_payment >= 0)` |
| `due_day_of_month` | `SMALLINT` | `NULL CHECK (due_day_of_month BETWEEN 1 AND 31)` |
| `status` | `TEXT` | `NOT NULL DEFAULT 'active' CHECK (status IN ('active','paid_off'))` |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` |

#### `transactions`
Core immutable-style ledger written via atomic RPCs.
| Column | Type | Constraints |
|---|---|---|
| `id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` |
| `user_id` | `UUID` | `NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE` |
| `account_id` | `UUID` | `NOT NULL REFERENCES finance_accounts(id) ON DELETE RESTRICT` |
| `category_id` | `UUID` | `NULL REFERENCES finance_categories(id) ON DELETE SET NULL` |
| `recurring_id` | `UUID` | `NULL REFERENCES recurring_transactions(id) ON DELETE SET NULL` |
| `savings_goal_id` | `UUID` | `NULL REFERENCES savings_goals(id) ON DELETE SET NULL` |
| `debt_id` | `UUID` | `NULL REFERENCES debts(id) ON DELETE SET NULL` |
| `type` | `TEXT` | `NOT NULL CHECK (type IN ('income','expense','transfer'))` |
| `transfer_direction` | `TEXT` | `NULL CHECK (transfer_direction IN ('in','out'))` |
| `transfer_pair_id` | `UUID` | `NULL REFERENCES transactions(id) ON DELETE CASCADE` |
| `amount` | `NUMERIC(15,2)` | `NOT NULL CHECK (amount > 0)` |
| `occurred_on` | `DATE` | `NOT NULL` |
| `merchant` | `TEXT` | `NOT NULL DEFAULT ''` |
| `notes` | `TEXT` | `NOT NULL DEFAULT ''` |
| `receipt_path` | `TEXT` | `NULL` |
| `idempotency_key` | `TEXT` | `NULL` |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` |

- **Constraints:**
  - `CHECK ((type = 'transfer' AND transfer_direction IS NOT NULL AND category_id IS NULL) OR (type <> 'transfer' AND transfer_direction IS NULL AND transfer_pair_id IS NULL))`
  - `UNIQUE (user_id, idempotency_key)`
- **Indexes:**
  - `INDEX idx_transactions_user_date ON transactions(user_id, occurred_on DESC, created_at DESC)`
  - `INDEX idx_transactions_account ON transactions(account_id, occurred_on DESC)`
  - `INDEX idx_transactions_category_date ON transactions(user_id, category_id, occurred_on) WHERE type = 'expense'`

#### `budgets`
| Column | Type | Constraints |
|---|---|---|
| `id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` |
| `user_id` | `UUID` | `NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE` |
| `category_id` | `UUID` | `NOT NULL REFERENCES finance_categories(id) ON DELETE CASCADE` |
| `month_date` | `DATE` | `NOT NULL CHECK (EXTRACT(DAY FROM month_date) = 1)` |
| `limit_amount` | `NUMERIC(15,2)` | `NOT NULL CHECK (limit_amount > 0)` |
| `alert_threshold_pct` | `SMALLINT` | `NOT NULL DEFAULT 80 CHECK (alert_threshold_pct BETWEEN 1 AND 100)` |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` |

- **Constraints:** `UNIQUE (user_id, category_id, month_date)`.

---

### 3.5 Habits & Routines (3 Tables)

#### `routines`
| Column | Type | Constraints |
|---|---|---|
| `id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` |
| `user_id` | `UUID` | `NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE` |
| `name` | `TEXT` | `NOT NULL` |
| `time_of_day` | `TEXT` | `NOT NULL DEFAULT 'morning' CHECK (time_of_day IN ('morning','afternoon','evening','anytime'))` |
| `description` | `TEXT` | `NOT NULL DEFAULT ''` |
| `position` | `SMALLINT` | `NOT NULL DEFAULT 0` |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` |

#### `habits`
| Column | Type | Constraints |
|---|---|---|
| `id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` |
| `user_id` | `UUID` | `NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE` |
| `routine_id` | `UUID` | `NULL REFERENCES routines(id) ON DELETE SET NULL` |
| `goal_id` | `UUID` | `NULL REFERENCES goals(id) ON DELETE SET NULL` |
| `name` | `TEXT` | `NOT NULL CHECK (char_length(name) BETWEEN 1 AND 120)` |
| `category` | `TEXT` | `NOT NULL DEFAULT 'health' CHECK (category IN ('health','mindfulness','learning','productivity','finance','other'))` |
| `frequency_type` | `TEXT` | `NOT NULL DEFAULT 'daily' CHECK (frequency_type IN ('daily','weekly_target','custom_days'))` |
| `target_per_period` | `SMALLINT` | `NOT NULL DEFAULT 1 CHECK (target_per_period BETWEEN 1 AND 7)` |
| `scheduled_days` | `SMALLINT[]` | `NOT NULL DEFAULT '{1,2,3,4,5,6,7}'` |
| `grace_days_per_week` | `SMALLINT` | `NOT NULL DEFAULT 1 CHECK (grace_days_per_week BETWEEN 0 AND 3)` |
| `reminder_time` | `TIME` | `NULL` |
| `is_archived` | `BOOLEAN` | `NOT NULL DEFAULT false` |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` |

- **Indexes:** `INDEX idx_habits_user_active ON habits(user_id, is_archived)`.

#### `habit_logs`
| Column | Type | Constraints |
|---|---|---|
| `id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` |
| `user_id` | `UUID` | `NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE` |
| `habit_id` | `UUID` | `NOT NULL REFERENCES habits(id) ON DELETE CASCADE` |
| `log_date` | `DATE` | `NOT NULL` |
| `status` | `TEXT` | `NOT NULL DEFAULT 'completed' CHECK (status IN ('completed','partial','skipped_grace'))` |
| `completed_count` | `SMALLINT` | `NOT NULL DEFAULT 1 CHECK (completed_count >= 0)` |
| `note` | `TEXT` | `NOT NULL DEFAULT ''` |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` |

- **Constraints & Indexes:** `UNIQUE (habit_id, log_date)`, `INDEX idx_habit_logs_user_date ON habit_logs(user_id, log_date DESC)`.

---

### 3.6 Calendar & Scheduling (1 Table)

#### `calendar_events`
| Column | Type | Constraints |
|---|---|---|
| `id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` |
| `user_id` | `UUID` | `NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE` |
| `title` | `TEXT` | `NOT NULL CHECK (char_length(title) BETWEEN 1 AND 160)` |
| `description` | `TEXT` | `NOT NULL DEFAULT ''` |
| `location` | `TEXT` | `NOT NULL DEFAULT ''` |
| `category` | `TEXT` | `NOT NULL DEFAULT 'personal' CHECK (category IN ('work','personal','health','finance','reminder','other'))` |
| `color` | `TEXT` | `NOT NULL DEFAULT '#2563EB'` |
| `starts_at` | `TIMESTAMPTZ` | `NOT NULL` |
| `ends_at` | `TIMESTAMPTZ` | `NOT NULL CHECK (ends_at > starts_at)` |
| `is_all_day` | `BOOLEAN` | `NOT NULL DEFAULT false` |
| `recurrence_rule` | `JSONB` | `NULL` |
| `parent_event_id` | `UUID` | `NULL REFERENCES calendar_events(id) ON DELETE CASCADE` |
| `original_start_at` | `TIMESTAMPTZ` | `NULL` |
| `is_cancelled` | `BOOLEAN` | `NOT NULL DEFAULT false` |
| `reminder_minutes_before` | `INTEGER` | `NULL CHECK (reminder_minutes_before >= 0)` |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` |

- **Indexes:** `INDEX idx_calendar_events_user_window ON calendar_events(user_id, starts_at, ends_at)`, `INDEX idx_calendar_events_parent ON calendar_events(parent_event_id) WHERE parent_event_id IS NOT NULL`.

---

### 3.7 AI Personal Assistant (5 Tables)

#### `ai_conversations` & `ai_messages`
- `ai_conversations`: `id`, `user_id`, `title TEXT NOT NULL DEFAULT 'New Conversation'`, `created_at`, `updated_at`. Index: `(user_id, updated_at DESC)`.
- `ai_messages`: `id`, `user_id`, `conversation_id UUID NOT NULL REFERENCES ai_conversations(id) ON DELETE CASCADE`, `role TEXT NOT NULL CHECK (role IN ('user','assistant','system'))`, `content TEXT NOT NULL`, `grounded_data JSONB NULL` (stores raw verified DB summaries separate from LLM prose), `created_at`. Index: `(conversation_id, created_at ASC)`.

#### `ai_action_proposals`
Stores pending state-changing proposals awaiting explicit user confirmation.
| Column | Type | Constraints |
|---|---|---|
| `id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` |
| `user_id` | `UUID` | `NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE` |
| `conversation_id` | `UUID` | `NOT NULL REFERENCES ai_conversations(id) ON DELETE CASCADE` |
| `message_id` | `UUID` | `NULL REFERENCES ai_messages(id) ON DELETE SET NULL` |
| `action_type` | `TEXT` | `NOT NULL CHECK (action_type IN ('create_task','create_calendar_event','create_habit','upsert_budget'))` |
| `summary` | `TEXT` | `NOT NULL` |
| `payload` | `JSONB` | `NOT NULL` |
| `status` | `TEXT` | `NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','confirmed','rejected','expired'))` |
| `expires_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT (now() + interval '15 minutes')` |
| `resolved_at` | `TIMESTAMPTZ` | `NULL` |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` |

- **Indexes:** `INDEX idx_ai_proposals_user_status ON ai_action_proposals(user_id, status, expires_at)`.

#### `ai_daily_insights` & `ai_usage_logs`
- `ai_daily_insights`: `id`, `user_id`, `insight_date DATE NOT NULL`, `factual_summary JSONB NOT NULL`, `narrative TEXT NOT NULL`, `suggestions JSONB NOT NULL`, `created_at`. Constraint: `UNIQUE (user_id, insight_date)`.
- `ai_usage_logs`: `id`, `user_id`, `usage_date DATE NOT NULL DEFAULT CURRENT_DATE`, `request_count INTEGER NOT NULL DEFAULT 0`, `input_tokens INTEGER NOT NULL DEFAULT 0`, `output_tokens INTEGER NOT NULL DEFAULT 0`, `updated_at`. Constraint: `UNIQUE (user_id, usage_date)`.

---

## 4. Row Level Security (RLS) Policies

Every table applies strict RLS:

```sql
ALTER TABLE <table_name> ENABLE ROW LEVEL SECURITY;
ALTER TABLE <table_name> FORCE ROW LEVEL SECURITY;

CREATE POLICY "<table_name>_select_own" ON <table_name>
  FOR SELECT TO authenticated
  USING ((select auth.uid()) = user_id);

CREATE POLICY "<table_name>_insert_own" ON <table_name>
  FOR INSERT TO authenticated
  WITH CHECK ((select auth.uid()) = user_id);

CREATE POLICY "<table_name>_update_own" ON <table_name>
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);

CREATE POLICY "<table_name>_delete_own" ON <table_name>
  FOR DELETE TO authenticated
  USING ((select auth.uid()) = user_id);
```

**Special Policy Cases:**
- `profiles`: uses `(select auth.uid()) = id` instead of `user_id`.
- **Cross-Table Ownership Guard:** Tables with FKs (`tasks`, `transactions`, `budgets`, `habit_logs`, `goal_milestones`, `task_tags`, `task_dependencies`, `ai_messages`, `ai_action_proposals`) include `WITH CHECK` verification (or foreign-key owner validation inside triggers/RPCs) ensuring a user cannot link their own record to another tenant's `project_id`, `goal_id`, `account_id`, or `category_id`.

---

## 5. Atomic PostgreSQL RPCs & Triggers (`SECURITY INVOKER`)

All monetary mutations run inside single-transaction PostgreSQL functions marked `SECURITY INVOKER` so `auth.uid()` and RLS policies remain active:

1. **`record_transaction(...)`**:
   - Verifies account ownership (`auth.uid()`) and checks `idempotency_key`.
   - Inserts into `transactions` (`income` or `expense`).
   - Atomically updates `finance_accounts.current_balance` (`+ amount` for income, `- amount` for expense).
   - If `savings_goal_id` is supplied, updates `savings_goals.current_amount`.
   - If `debt_id` is supplied, decrements `debts.remaining_amount` (clamped `>= 0`, transitioning `status = 'paid_off'` when zero).
   - Evaluates monthly `budgets` usage and inserts a deduplicated `notifications` row when crossing `alert_threshold_pct` or `100%`.
2. **`create_account_transfer(from_account_id, to_account_id, amount, occurred_on, notes, idempotency_key)`**:
   - Enforces `from_account_id <> to_account_id` and both owned by `auth.uid()`.
   - Inserts two paired `transactions` rows (`transfer_direction = 'out'` and `'in'`), links `transfer_pair_id`, and atomically debits `from_account` and credits `to_account`.
3. **`delete_transaction_atomic(transaction_id)`**:
   - Reverses `current_balance` (and both sides if `type = 'transfer'`), reverses linked `savings_goal_id` / `debt_id` adjustments, and deletes the transaction row(s) atomically.
4. **`handle_new_user()` (`AFTER INSERT ON auth.users`, `SECURITY DEFINER`, fixed `search_path = public`)**:
   - Creates `profiles` row, 7 default `dashboard_layouts` rows, and 10 starter `finance_categories` (`Salary`, `Freelance`, `Housing`, `Groceries`, `Dining`, `Transport`, `Utilities`, `Entertainment`, `Health`, `Shopping`).

---

## 6. Supabase Storage Buckets & Policies

| Bucket | Visibility | Max File Size | Allowed MIME Types | Path Pattern & RLS Rule |
|---|---|---|---|---|
| `avatars` | Private (signed URLs) | 2 MB | `image/png`, `image/jpeg`, `image/webp` | `{user_id}/avatar.{ext}` — user may CRUD only when `(storage.foldername(name))[1] = (select auth.uid())::text` |
| `receipts` | Private (signed URLs) | 5 MB | `image/png`, `image/jpeg`, `image/webp`, `application/pdf` | `{user_id}/{transaction_id}/{filename}` — strict folder ownership matching `(select auth.uid())::text` |
