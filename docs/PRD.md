# Product Requirements Document (PRD): LifeTracker

**Version:** 1.0  
**Status:** Phase 0 — Planning & Architecture  
**Product Tagline:** *"One platform to understand, organize, and improve your life."*

---

## 1. Executive Summary & Product Vision

**LifeTracker** is a unified, AI-powered personal life management platform built as a production-oriented SaaS web application. Rather than forcing individuals to split their daily lives across disconnected to-do lists, spreadsheets, habit apps, calendars, and chat tools, LifeTracker connects productivity, personal finance, habits, long-term goals, scheduling, and grounded AI assistance onto a single relational backbone.

### 1.1 Product Philosophy
LifeTracker is built on three core principles:
1. **Connected Life Graph Over Disconnected CRUD:** Every action contributes to a broader picture. Tasks and habits link to long-term goals; savings goals connect to financial accounts and life milestones; calendar schedules combine events, time-blocked tasks, recurring bills, and habit windows without duplicating data.
2. **Actionable Clarity Over Visual Clutter:** Inspired by Linear, Notion, Stripe Dashboard, Todoist, and Raycast, LifeTracker defaults to a crisp, minimalist light interface. Metrics use fixed tabular typography, restrained accents, and high information density without decorative noise.
3. **Grounded, Safe Intelligence:** The built-in Gemini AI assistant analyzes the user's actual records through strictly scoped, read-only server tools. Factual analytics are visually and structurally separated from AI recommendations, and any write operation requires explicit user confirmation.

---

## 2. Target Audience & User Personas

LifeTracker serves individuals seeking structured control over both day-to-day execution and long-term personal growth.

### Persona 1: Maya — University Student (Computer Science & Part-Time Intern)
- **Context:** Balances coursework deadlines, internship tasks, part-time income, tight monthly allowance, and fitness habits.
- **Pain Points:** Overspends on dining late in the month; misses assignment milestones; drops study habits after a single missed exam week.
- **Key LifeTracker Workflows:** Tracks assignment tasks under a `"Semester 6"` project linked to a `"Graduate with Honors"` goal; logs daily café/grocery expenses against a monthly budget with 80%/100% alerts; relies on compassionate habit grace days during finals.

### Persona 2: Alex — Full-Time Software Engineer / Knowledge Worker
- **Context:** Manages work sprints alongside personal side projects, monthly salary, savings targets, and gym routines.
- **Pain Points:** Context-switches between Jira/Linear, spreadsheets, and personal notes; lacks visibility into whether daily time aligns with personal annual goals.
- **Key LifeTracker Workflows:** Triages `"Today"` in the Personal Dashboard; uses Kanban + time tracking on side-project tasks; views unified Calendar to avoid double-booking evening workouts and deep-work blocks; asks the AI assistant for a weekly review every Sunday.

### Persona 3: Nadia — Freelance Product Designer
- **Context:** Irregular project income, multiple client deliverables, business vs. personal wallets, quarterly savings goals, and self-imposed deadlines.
- **Pain Points:** Mixes client invoice income with personal spending; forgets recurring software subscriptions; struggles to estimate weekly focus capacity.
- **Key LifeTracker Workflows:** Separates `"Checking"`, `"Tax Reserve"`, and `"Cash"` wallets using internal transfers; monitors recurring subscription transactions; exports monthly CSV/JSON reports for tax prep; uses AI insights to flag budget drift.

### Persona 4: Ryan — Early-Stage Solo Founder / Entrepreneur
- **Context:** Runs lean operations, tracks personal runway, sets quarterly OKR-style personal milestones, and protects focus blocks.
- **Pain Points:** Overwhelmed by sprawling dashboards; wants one keyboard-driven (`Cmd+K`) workspace to capture tasks, log runway expenses, and audit personal consistency.
- **Key LifeTracker Workflows:** Uses `Cmd+K` Quick Add across modules; tracks milestone-driven goals linked to tasks and savings goals; reviews cross-module productivity vs. spending trends in Reports.

---

## 3. Cross-Module Integration Matrix (The Life Graph)

LifeTracker avoids siloed tables by enforcing explicit relational links and live server-side projections across modules:

| Source Module | Target Module | Integration Mechanism | User Value |
|---|---|---|---|
| **Tasks** | **Goals** | `tasks.goal_id` FK (`ON DELETE SET NULL`) | Completing tasks automatically updates task-driven goal progress (`progress_mode = 'tasks'`). |
| **Habits** | **Goals** | `habits.goal_id` FK (`ON DELETE SET NULL`) | Connects daily behavioral consistency to multi-month life objectives. |
| **Finance (`savings_goals`)** | **Goals** | `savings_goals.goal_id` FK (`ON DELETE SET NULL`) | Financial savings targets (`Emergency Fund`) automatically advance linked life goals (`progress_mode = 'savings'`). |
| **Tasks + Habits + Finance + Goals** | **Calendar** | Server-side unified projection (`get_calendar_window`) | Single timeline showing `calendar_events`, scheduled `tasks`, `habits` windows, `recurring_transactions` due dates, and `goals`/`goal_milestones` deadlines. |
| **All Core Modules** | **Dashboard** | Customizable widget layout (`dashboard_layouts`) | Morning command center showing today's tasks, habits due, upcoming schedule, cashflow pulse, active goals, and cached AI daily brief. |
| **All Core Modules** | **AI Assistant** | Allowlisted read tools + `ai_action_proposals` | Answers natural-language cross-domain questions with exact verified metrics and proposes confirmed actions (e.g., schedule focus blocks, create tasks, adjust budgets). |
| **All Core Modules** | **Reports & Analytics** | Server-side aggregations & CSV/JSON export | Correlates task completion, focus hours, habit consistency, goal completion, and net financial cashflow across weekly/monthly periods. |

---

## 4. Functional Requirements by Module

### A. Onboarding & Portfolio Demo Experience
- **FR-A1 (Standard Auth):** Users can sign up and log in using email/password or OAuth via Supabase Auth, with password reset and email verification flows.
- **FR-A2 (Guided Onboarding):** New accounts complete a lightweight 3-step setup (`timezone`, base `currency`, optional starter wallet & first goal) before entering `/dashboard`.
- **FR-A3 (One-Click Demo Mode):** The landing and login pages provide a `"Try Live Demo"` button that authenticates into a dedicated, pre-seeded Demo Account (`profiles.is_demo = true`) containing realistic multi-month tasks, projects, wallets, transactions, budgets, habits, goals, calendar events, and AI conversation history.
- **FR-A4 (Demo Guardrails):** Demo accounts reset or sanitize mutations cleanly and enforce stricter daily AI rate limits to prevent abuse on public deployments.

### B. Personal Dashboard (`/dashboard`)
- **FR-B1 (Daily Overview):** Displays contextual greeting, local date (in user's IANA timezone), and four top-level KPI summary cards: Tasks Due Today, Monthly Net Cashflow, 30-Day Habit Consistency, and Active Goal Progress.
- **FR-B2 (Actionable Widgets):** Provides interactive inline check-off for Today's Priority Tasks and Today's Scheduled Habits, plus Upcoming Schedule (next 24–48h) and Monthly Budget Watchlist.
- **FR-B3 (Weekly & Monthly Pulse):** Summarizes completed vs. planned tasks and income vs. expenses for the active week and month.
- **FR-B4 (Widget Customization):** Users can toggle widget visibility, collapse state, and display order, persisted in `dashboard_layouts`.
- **FR-B5 (AI Daily Insight):** Displays one concise, grounded daily brief generated and cached per `(user_id, local_date)` inside `ai_daily_insights`, separating verified metrics from one actionable recommendation, with an on-demand refresh action (rate-limited).

### C. Task & Productivity Management (`/tasks`)
- **FR-C1 (Task CRUD & Metadata):** Create, edit, archive, and delete tasks with title, markdown description, status (`todo | in_progress | blocked | done | archived`), priority (`low | medium | high | urgent`), `due_at`, optional `scheduled_start_at`/`scheduled_end_at`, `estimated_minutes`, `project_id`, and `goal_id`.
- **FR-C2 (Multi-View Workspace):** Switch seamlessly between **List View** (grouped/sortable), **Kanban Board** (drag-and-drop across status columns using fractional `position` indexing via `@dnd-kit`), and **Task Calendar View**.
- **FR-C3 (Subtasks & Tags):** Unlimited checklist subtasks (`task_subtasks`) with completion progress counters (`3/4`) and reusable color-coded `tags`.
- **FR-C4 (Projects):** Organize tasks into color/icon-tagged `projects` with active/completed/archived lifecycle states. Deleting a project preserves its tasks via `ON DELETE SET NULL`.
- **FR-C5 (Task Dependencies):** Define `task_dependencies` (`task_id` depends on `depends_on_task_id`) with cycle prevention and visual `"Blocked by"` indicators when prerequisites are incomplete.
- **FR-C6 (Recurring Tasks):** Support structured recurrence rules (`daily | weekly | monthly | custom_interval`). Completing a recurring task automatically spawns the next occurrence while preserving historical completion records.
- **FR-C7 (Focus Time Tracking):** Built-in single-active-timer (`time_entries`) accessible from any task row and persisted in a global bottom/header bar; enforces at most one active timer per user at the database level (`WHERE ended_at IS NULL`) and records manual or tracked duration entries.

### D. Personal Finance Management (`/finance`)
- **FR-D1 (Fixed-Precision Monetary Modeling):** All monetary values are stored in PostgreSQL `NUMERIC(15,2)` using the user's configured single base currency (`profiles.currency`, default `USD`). All TypeScript calculations execute in integer minor units (cents) without floating-point arithmetic.
- **FR-D2 (Multi-Wallet Accounts):** Manage multiple accounts (`checking`, `savings`, `cash`, `credit_card`, `investment`, `other`) with `initial_balance` and system-maintained `current_balance`. Accounts with existing transactions archive (`is_archived = true`) rather than hard-deleting.
- **FR-D3 (Atomic Ledger & Transfers):** Record `income`, `expense`, and `transfer` transactions via atomic PostgreSQL RPCs. Internal transfers create two linked rows (`transfer_pair_id`, `transfer_direction = 'out' | 'in'`) so wallet balances stay accurate without inflating income or expense analytics.
- **FR-D4 (Categories & Monthly Budgets):** Custom + default `finance_categories` (`income | expense`). Monthly budgets (`budgets`, keyed to first-of-month `month_date`) track actual spend vs. limit, exposing threshold states (`normal < 80%`, `warning >= 80%`, `exceeded >= 100%`) and triggering in-app `notifications`.
- **FR-D5 (Recurring Transactions):** Define recurring income/expense templates (`next_run_date`, `auto_post` or confirm-to-post) backed by unique `idempotency_key` enforcement to eliminate duplicate postings.
- **FR-D6 (Savings Goals & Debt Tracking):** Track dedicated `savings_goals` (optionally linked to `finance_accounts` and parent `goals`) and `debts` (principal, remaining balance, APR/interest rate, minimum payment, due day) with clear payoff progress.
- **FR-D7 (Spending Analytics & Summaries):** Visualize monthly income vs. expense cashflow, category breakdown, and net worth composition via Recharts.

### E. Habit & Routine Tracking (`/habits`)
- **FR-E1 (Flexible Scheduling):** Create habits with `daily`, `weekly_target` (e.g., 4x/week), or `custom_days` (specific weekdays) frequency, organized under categories and optional `routines` (`Morning`, `Evening`, `Deep Work`).
- **FR-E2 (Compassionate Streak & Consistency Mechanics):** Track `habit_logs` with `status` (`completed | partial | skipped_grace`), `completed_count`, and local `log_date`. Calculate:
  - **Rolling 30-Day Consistency Rate (%):** Primary health indicator immune to single-day resets.
  - **Compassionate Streak:** Honors rest days (non-scheduled days) and configurable `grace_days_per_week` (`0–3`), allowing a user to preserve momentum without punitive zeroing after a single sick or travel day.
- **FR-E3 (Habit Heatmap & Historical Performance):** Display a 30/90-day contribution calendar grid per habit, plus historical completion rates and routine completion flows.
- **FR-E4 (Reminders & Goal Links):** Support reminder time preferences (surfaced in notifications/calendar) and optional `goal_id` links.

### F. Goals & Life Planning (`/goals`)
- **FR-F1 (Goal Horizons & Categories):** Manage `short_term` (weeks/quarter) and `long_term` (year+) goals across categories (`career`, `finance`, `health`, `learning`, `personal`, `other`) with target dates and rich notes.
- **FR-F2 (Milestones & Multi-Mode Progress):** Support ordered `goal_milestones` with due dates. Support four explicit `progress_mode` calculations:
  - `manual` (user-set 0–100%)
  - `milestones` (% of completed milestones)
  - `tasks` (% of linked `tasks` completed)
  - `savings` (linked `savings_goals` progress)
- **FR-F3 (Goal History & Visualization):** Maintain completed/archived goal history and clear progress visualization showing linked tasks, habits, milestones, and savings contributions in one detail drawer/page.

### G. Calendar & Scheduling (`/calendar`)
- **FR-G1 (Unified Time Views):** Provide `Day`, `Week`, and `Month` calendar views projecting five entity layers onto one timeline:
  1. `calendar_events` (standalone & recurring events with exception support)
  2. Scheduled & due `tasks`
  3. Habit schedule windows
  4. Goal & milestone deadlines
  5. Upcoming recurring bills/income dates
- **FR-G2 (Layer Filtering & Drag/Quick Scheduling):** Filter calendar layers independently; click any slot to create an event or schedule an unscheduled task.
- **FR-G3 (Conflict Detection):** Automatically detect overlapping time blocks across `calendar_events` and scheduled `tasks` on create/update/drag, surfacing an actionable conflict warning banner before saving.

### H. AI Personal Assistant (`/assistant` & Global Drawer)
- **FR-H1 (Global Drawer + Full Workspace):** Accessible via the top-bar AI button on any route (retaining current page context) and as a dedicated full-screen workspace at `/assistant` with persisted `ai_conversations` and `ai_messages`.
- **FR-H2 (Natural-Language Personal Analytics):** Answers questions about finances (`"How much did I spend on dining this month?"`), tasks (`"What should I prioritize this week?"`), habits (`"Which habits am I struggling with?"`), and goals (`"Am I on track for my emergency fund?"`).
- **FR-H3 (Strict Grounding & Factual Separation):** AI responses stream via Server-Sent Events (SSE) with distinct payload blocks:
  - **Verified Data Card:** Raw JSON figures returned directly by typed backend read tools (never edited or paraphrased by the LLM).
  - **AI Narrative & Suggestions:** Clearly labeled interpretive guidance generated by Gemini.
- **FR-H4 (Confirmed Action Proposals):** When the user asks the AI to take action (e.g., create tasks, block focus time, adjust a budget cap), the backend creates an `ai_action_proposals` record (`status = 'pending'`, 15-minute TTL) and renders a confirmation card. Execution occurs **only** after explicit user click on `"Confirm & Apply"`.
- **FR-H5 (Security & Cost Controls):** Zero client-side API keys, zero raw SQL access, strict `auth.uid()` session injection, Zod tool validation, and per-user daily token/request budgets (`ai_usage_logs`).

### I. Reports & Analytics (`/reports`)
- **FR-I1 (Cross-Domain Trends):** Provide weekly and monthly comparison reports covering:
  - Productivity: tasks completed, on-time completion rate, tracked focus hours by project.
  - Finance: monthly income vs. expense trend, savings rate %, category distribution, budget adherence.
  - Habits & Goals: 30/90-day consistency trends and milestone velocity.
- **FR-I2 (Period Comparisons):** Compare current month/week directly against prior period with delta badges.
- **FR-I3 (Data Export):** Download filtered financial transactions, tasks, habits, or full JSON/CSV archive via `/api/reports/export`.

### J. User Settings & Personalization (`/settings`)
- **FR-J1 (Profile & Localization):** Update display name, avatar (Supabase Storage), IANA `timezone`, `locale`, and base `currency`.
- **FR-J2 (Theme & Appearance):** Default **Light UI** with optional **Dark UI** toggle persisted in profile & SSR-safe theme cookie/class.
- **FR-J3 (Notifications & Privacy):** Configure in-app budget alerts, task/habit reminders, and AI daily brief preferences.
- **FR-J4 (Data Portability & Account Security):** Full personal data export (JSON/CSV), password update, active session management, and permanent self-service account deletion (`DELETE` cascade).

---

## 5. Non-Functional Requirements

| Category | Target Requirement |
|---|---|
| **Performance** | Initial authenticated page SSR TTFB < 400ms (warm); LCP < 2.0s; CLS < 0.05; INP < 150ms. Optimistic mutations via TanStack Query for task toggles, habit check-ins, and Kanban moves. |
| **Security & Isolation** | 100% of user tables enforce PostgreSQL `ENABLE` + `FORCE ROW LEVEL SECURITY` scoped to `(select auth.uid()) = user_id`. Zero `SERVICE_ROLE` usage in user paths; strict CSP & security headers. |
| **Financial Precision** | Exact decimal storage `NUMERIC(15,2)`; zero binary floating-point rounding drift in sums, transfers, budgets, or savings rollups. |
| **Accessibility** | WCAG 2.1 Level AA contrast (`>= 4.5:1` normal text), full keyboard navigation (`Cmd+K`, Tab focus rings, Escape to close drawers/modals), `aria-label` on icon buttons, `prefers-reduced-motion` compliance. |
| **Responsive Design** | Tested across `375px` (mobile), `768px` (tablet), `1024px` (laptop), and `1440px` (desktop) with zero horizontal overflow. |
| **Reliability & Observability** | Structured JSON server logs (`requestId`, `module`, `latencyMs`, `status`, never logging PII or financial amounts in clear debug logs); `/api/health` endpoint; graceful error boundaries. |
| **Maintainability** | Strict TypeScript (`strict: true`, `noUncheckedIndexedAccess: true`), modular domain boundaries, Vitest unit/integration suite + Playwright E2E + automated RLS isolation test in CI. |

---

## 6. Explicit Out-of-Scope / Post-v1 Non-Goals
To ensure high execution quality and avoid bloated half-finished features, the following are explicitly excluded from v1:
- Automated bank account Open Banking / Plaid API syncing (manual ledger + CSV export is v1).
- Real-time multi-currency FX conversion across wallets (single user base currency in v1).
- Multi-user shared workspaces, team permissions, or real-time CRDT collaboration.
- External two-way Google Calendar / Apple Calendar OAuth sync (internal unified calendar + `.ics` export option post-v1).
- Native iOS/Android mobile binaries (responsive web app / PWA ergonomics in v1).

---

## 7. Portfolio Quality & Acceptance Criteria
LifeTracker is considered complete for portfolio release only when:
1. All 9 product modules operate end-to-end against real Supabase PostgreSQL persistence with zero mocked production data.
2. One-click Demo Mode showcases rich, realistic, cross-linked life data safely.
3. Multi-user Playwright tests prove User B cannot read or mutate User A's records through any action, route, or RPC.
4. AI Assistant demonstrably distinguishes grounded tool output from generative narrative and blocks mutations without user confirmation.
5. Docker Compose (`Dockerfile` + `docker-compose.yml`), GitHub Actions CI, and comprehensive `docs/` documentation are clean, accurate, and verified.
