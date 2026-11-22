# API & Server Actions Design: LifeTracker

**Version:** 1.0  
**Transport Strategy:** Typed Next.js Server Actions + Focused Route Handlers

---

## 1. Response Contracts & Error Handling

### 1.1 Standard `ActionResult<T>` Contract
Every Next.js Server Action returns a predictable discriminated union rather than throwing uncaught exceptions across the RSC boundary:

```typescript
export type ErrorCode =
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'VALIDATION_ERROR'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'RATE_LIMITED'
  | 'EXPIRED'
  | 'INTERNAL_ERROR';

export type ActionResult<T> =
  | { ok: true; data: T }
  | {
      ok: false;
      error: {
        code: ErrorCode;
        message: string;
        fieldErrors?: Record<string, string[]>;
      };
    };
```

### 1.2 Route Handler HTTP Status Mapping

| ErrorCode | HTTP Status | Meaning |
|---|---|---|
| `VALIDATION_ERROR` | `400 Bad Request` | Zod schema validation failure |
| `UNAUTHORIZED` | `401 Unauthorized` | Missing or expired Supabase session |
| `FORBIDDEN` | `403 Forbidden` | Cross-tenant access blocked or demo restriction |
| `NOT_FOUND` | `404 Not Found` | Resource missing or not owned by user |
| `CONFLICT` | `409 Conflict` | Duplicate idempotency key, active timer collision, or dependency cycle |
| `EXPIRED` | `410 Gone` | AI action proposal exceeded 15-minute TTL |
| `RATE_LIMITED` | `429 Too Many Requests` | AI quota or request burst exceeded |
| `INTERNAL_ERROR` | `500 Internal Server Error` | Unhandled server or upstream error (details scrubbed) |

---

## 2. Pagination, Filtering & Sorting Strategy

- **Cursor-Based Pagination (`transactions`, `notifications`, `ai_messages`):** Uses `(occurred_on, created_at, id)` or `(created_at, id)` base64-encoded cursors (`limit` default `25`, max `100`) to avoid offset drift on live ledgers.
- **Window-Based Queries (`calendar`, `habit_logs`):** Bounded by `[startDate, endDate]` in user-local timezone (max 90-day range per query).
- **Filtered Collection Queries (`tasks`, `goals`, `projects`):** Typed filter DTOs (`status`, `priority`, `projectId`, `goalId`, `tagId`, `search`) validated via Zod and mapped directly to indexed Supabase query predicates.

---

## 3. Server Actions Catalog (`src/modules/*/actions.ts`)

All Server Actions perform: (1) `await requireUser()` (`supabase.auth.getUser()`), (2) `schema.safeParse(input)`, (3) RLS-enforced Supabase write / RPC, and (4) `revalidatePath(...)`.

### 3.1 Auth & Onboarding (`src/modules/auth/actions.ts`)
| Action | Input Schema Summary | Behavior & Side Effects |
|---|---|---|
| `signInWithPassword` | `{ email, password }` | Authenticates via Supabase Auth; redirects `/dashboard` or `/onboarding`. |
| `signUpWithPassword` | `{ fullName, email, password }` | Creates auth user; DB trigger provisions `profiles`, `dashboard_layouts`, `finance_categories`. |
| `signInAsDemo` | `{}` | Server-side authenticates the dedicated Demo Account (`DEMO_USER_EMAIL` + `DEMO_USER_PASSWORD` from server env only). |
| `signOut` | `{}` | Clears session cookies and redirects `/login`. |
| `completeOnboarding` | `{ timezone, locale, currency, starterAccount?, starterGoal? }` | Updates `profiles`, optionally creates initial wallet and goal, marks `onboarding_completed = true`. |

### 3.2 Dashboard (`src/modules/dashboard/actions.ts`)
- `updateDashboardLayout(items: Array<{ widgetKey, position, isVisible }>)` — persists custom widget order/visibility in `dashboard_layouts`.
- `refreshDailyBrief()` — forces regeneration of today's `ai_daily_insights` row (rate-limited to 3 refreshes/day per user).
- `markNotificationRead(notificationId?: string)` — marks one or all unread notifications read.

### 3.3 Tasks, Projects & Focus Timer (`src/modules/tasks/actions.ts`)
- `createTask(input)` — creates task + optional `task_tags` + optional `task_subtasks`; returns conflict warning metadata if `scheduled_start_at`/`scheduled_end_at` overlaps existing timed blocks.
- `updateTask(taskId, patch)` — updates fields; completing a recurring task invokes `spawnNextRecurringTask` atomically.
- `reorderTask(taskId, targetStatus, newPosition)` — updates `status` + fractional `position` for O(1) Kanban drag-and-drop.
- `deleteTask(taskId)` — deletes task and cascades subtasks/time entries.
- `toggleSubtask(subtaskId, isCompleted)` / `createSubtask(taskId, title)`
- `addTaskDependency(taskId, dependsOnTaskId)` — runs cycle detection DFS before inserting into `task_dependencies`.
- `createProject(input)` / `updateProject(projectId, patch)` / `deleteProject(projectId)` (`tasks.project_id` becomes `NULL`).
- `startTimer(taskId)` — checks for active `time_entries` row (`ended_at IS NULL`); returns `CONFLICT` unless `stopExisting: true` is passed, preventing silent dual timers.
- `stopTimer(timeEntryId, notes?)` — stamps `ended_at` and computes integer `duration_seconds`.
- `logManualTimeEntry(taskId, startedAt, endedAt, notes?)`.

### 3.4 Personal Finance (`src/modules/finance/actions.ts`)
- `createFinanceAccount(input)` / `updateFinanceAccount(accountId, patch)` / `archiveFinanceAccount(accountId)`
- `recordTransaction(input)` — validates positive numeric money string via regex `^\d{1,13}(\.\d{1,2})?$`, generates `idempotencyKey`, calls `record_transaction` RPC, revalidates `/finance`, `/dashboard`, `/goals`.
- `createAccountTransfer(input)` — calls `create_account_transfer` RPC (`fromAccountId`, `toAccountId`, `amount`, `occurredOn`, `notes`).
- `deleteTransaction(transactionId)` — calls `delete_transaction_atomic` RPC.
- `upsertBudget(categoryId, monthDate, limitAmount, alertThresholdPct)` — enforces `monthDate` as `YYYY-MM-01`.
- `createRecurringTransaction(input)` / `postRecurringDue(recurringId)` / `toggleRecurringActive(recurringId, isActive)`
- `createSavingsGoal(input)` / `updateSavingsGoal(id, patch)`
- `createDebt(input)` / `recordDebtPayment(debtId, accountId, amount, occurredOn)`

### 3.5 Habits & Routines (`src/modules/habits/actions.ts`)
- `createRoutine(input)` / `updateRoutine(id, patch)` / `deleteRoutine(id)`
- `createHabit(input)` / `updateHabit(id, patch)` / `archiveHabit(id)`
- `logHabitCheckIn(habitId, logDate, status: 'completed'|'partial'|'skipped_grace', note?)` — upserts `habit_logs` on `(habit_id, log_date)` after verifying `logDate` is not in the user's future timezone day.
- `deleteHabitLog(habitId, logDate)` — clears a day's check-in.

### 3.6 Goals & Milestones (`src/modules/goals/actions.ts`)
- `createGoal(input)` / `updateGoal(id, patch)` / `deleteGoal(id)` (`ON DELETE SET NULL` preserves child tasks/habits/savings).
- `createMilestone(goalId, input)` / `toggleMilestone(milestoneId, isCompleted)` / `deleteMilestone(milestoneId)`.

### 3.7 Calendar (`src/modules/calendar/actions.ts`)
- `createCalendarEvent(input)` — checks schedule overlaps (`detectScheduleConflicts`) unless `ignoreConflicts: true`.
- `updateCalendarEvent(eventId, patch, scope: 'single'|'series', occurrenceStartAt?)` — edits single exception row or base recurring series.
- `deleteCalendarEvent(eventId, scope: 'single'|'series', occurrenceStartAt?)` — marks single exception `is_cancelled = true` or deletes series.

### 3.8 Settings (`src/modules/settings/actions.ts`)
- `updateProfile(input)` — name, timezone, locale, currency, week start, theme (`light | dark | system`), notification preferences.
- `uploadAvatar(formData)` — validates MIME/size (< 2 MB) before uploading to `avatars/{user_id}/...`.
- `resetDemoWorkspace()` — available strictly when `profiles.is_demo = true`; restores clean seeded snapshot.
- `deleteAccount(confirmationEmail)` — verifies typed email match before deleting account via isolated auth admin revocation flow.

---

## 4. Route Handlers (`src/app/api/*`)

### 4.1 `GET /api/auth/callback`
Handles Supabase Auth PKCE `code` exchange and sets HttpOnly SSR cookies, redirecting to `/onboarding` or `/dashboard`.

### 4.2 `POST /api/ai/chat` (SSE Streaming)
**Request Body (Zod-validated):**
```json
{
  "conversationId": "uuid-optional",
  "message": "How much did I spend on dining this month?",
  "contextModule": "finance"
}
```
**Guards:** Authenticated user -> rate limit & `ai_usage_logs` daily cap check (standard: 40 req/day; demo: 10 req/day) -> prompt length `<= 2000` chars.  
**SSE Event Stream Types:**
- `event: conversation` — `{ conversationId }`
- `event: tool_result` — `{ toolName, label, verifiedData }` (raw DB output rendered directly in a Verified Data Card)
- `event: delta` — `{ text }` (streaming Gemini narrative response)
- `event: proposal` — `{ proposalId, actionType, summary, payload, expiresAt }` (rendered as Confirm/Dismiss card)
- `event: done` — `{ messageId, usage }`
- `event: error` — `{ code, message }`

### 4.3 `POST /api/ai/proposals/[id]/confirm` & `POST /api/ai/proposals/[id]/reject`
- Verifies session ownership (`user_id = auth.uid()`), `status = 'pending'`, and `expires_at > now()`.
- Re-validates `payload` against the target domain Zod schema (`createTaskSchema`, `createCalendarEventSchema`, `createHabitSchema`, `upsertBudgetSchema`).
- Atomically transitions status to `'confirmed'` before executing the domain write (returns `409 Conflict` if already resolved, `410 Gone` if expired).

### 4.4 `GET /api/reports/export`
**Query Params:** `?scope=transactions|tasks|habits|goals|all&format=csv|json&from=YYYY-MM-DD&to=YYYY-MM-DD`
- Enforces CSV formula-injection neutralization (prefixing leading `=`, `+`, `-`, `@` with `'`) on user-entered text cells.
- Sets `Content-Disposition: attachment; filename="lifetracker-<scope>-YYYY-MM-DD.<ext>"` and `Cache-Control: no-store`.

### 4.5 `GET /api/health`
Returns `{ status: "ok", timestamp }` (`200 OK`) for Docker Compose `HEALTHCHECK` and deployment readiness probes without exposing internal secrets or versions.

---

## 5. Gemini AI Tool Registry (`src/modules/ai/tools.ts`)

Every AI tool receives `userId` exclusively from the verified server session closure—**`userId` is never declared in any Gemini function parameter schema**.

### 5.1 Read-Only Analytical Tools
| Tool Name | Parameters (Zod) | Returned Verified Data |
|---|---|---|
| `get_monthly_finance_summary` | `{ month: "YYYY-MM" }` | Total income, total expenses, net cashflow, savings rate %, account balances |
| `get_spending_by_category` | `{ startDate: "YYYY-MM-DD", endDate: "YYYY-MM-DD" }` | Per-category totals, transaction counts, top merchants |
| `get_budget_status` | `{ month: "YYYY-MM" }` | Category budget limits, actual spent, % used, warning/exceeded flags |
| `get_savings_and_debts` | `{}` | Active savings goals progress & remaining debt balances/APRs |
| `get_tasks_overview` | `{ status?: string, projectId?: uuid, dueBefore?: "YYYY-MM-DD" }` | Counts by status/priority, overdue tasks, tasks due within range, focus minutes logged |
| `get_habit_consistency` | `{ days?: number (7..90) }` | Per-habit 30-day consistency %, compassionate streak, missed days, grace days remaining |
| `get_goals_progress` | `{ status?: string }` | Active goals, progress %, progress mode, upcoming milestones |
| `get_calendar_window` | `{ startDate: "YYYY-MM-DD", endDate: "YYYY-MM-DD" }` | Scheduled events, time-blocked tasks, due bills, and open focus slots |

### 5.2 Proposal-Only Mutation Tool (No Direct DB Write)
| Tool Name | Parameters (Zod) | Behavior |
|---|---|---|
| `propose_action` | `{ actionType: "create_task" \| "create_calendar_event" \| "create_habit" \| "upsert_budget", summary: string, payload: object }` | Validates payload structure, inserts `ai_action_proposals` row (`status = 'pending'`, 15m expiry), returns `proposalId` so the user can confirm or dismiss in the UI. Never writes directly to user domain tables. |
