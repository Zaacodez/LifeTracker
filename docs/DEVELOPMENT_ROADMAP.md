# Development Roadmap: LifeTracker

**Version:** 1.0  
**Execution Model:** Vertical Incremental Phases with Mandatory Verification Gates

---

## Phase Overview

| Phase | Name | Primary Objective | Gate Summary |
|---|---|---|---|
| **Phase 0** | Planning & Visual Design | 8 Architecture/Product Docs + 6 Portfolio Visual Mockups | User approval of specs & mockups |
| **Phase 1** | Foundation | Next.js scaffold, Design System, Auth, DB Schema + RLS, App Shell | Auth + Onboarding + RLS + CI baseline pass |
| **Phase 2** | Productivity | Tasks, Projects, Kanban/List/Calendar, Focus Timer, Unified Calendar, Dashboard v1 | Task/Kanban/Timer/Conflict tests pass |
| **Phase 3** | Personal Management | Finance Ledger & Budgets, Habits & Compassionate Streaks, Goals & Milestones, Dashboard v2 | Money math, Atomic Transfers & Streak tests pass |
| **Phase 4** | Intelligence | Gemini AI Assistant (SSE, Grounded Tools, Proposals), Daily Insights, Reports & Exports | AI guardrails, Confirmation flow & Exports pass |
| **Phase 5** | Production Readiness | Full E2E + 2-User RLS Audit, Performance Tuning, Docker + Compose, Final Portfolio README | CI green, Docker boots, Security checklist 100% |

---

## Phase 1: Foundation
**Goal:** Establish a strict, testable application skeleton with working Supabase Auth, database migrations, RLS enforcement, design tokens, and the core navigation shell.

### Deliverables
- Next.js (App Router, strict TypeScript), Tailwind CSS, shadcn/ui base components, `Plus Jakarta Sans` + `JetBrains Mono` fonts, Light/Dark theme tokens (`src/app/globals.css`).
- Core utilities: `src/lib/env.ts`, `src/lib/money.ts`, `src/lib/dates.ts`, `src/lib/errors.ts`, `src/lib/logger.ts`.
- Supabase SQL migrations (`supabase/migrations/0001_initial_schema.sql`, `0002_rls_policies.sql`, `0003_rpcs_and_triggers.sql`, `0004_storage.sql`) + deterministic `supabase/seed.sql` for Demo Account.
- Public Landing Page (`/`), Auth pages (`/login`, `/signup`, `/forgot-password`, `/reset-password`), One-Click Demo Login, and Guided Onboarding (`/onboarding`).
- Authenticated App Shell (`AppSidebar`, `TopBar`, `Cmd+K` Command Palette stub, `MobileNav`, `Notifications` popover) + `/settings` (Profile, Localization, Theme, Account Security).

### Acceptance Criteria
- [ ] `npm run typecheck`, `npm run lint`, and `npm run build` succeed cleanly.
- [ ] New user signup triggers profile + default widgets + default categories automatically.
- [ ] One-click Demo Login signs into the pre-seeded workspace safely.
- [ ] Unit tests verify `src/lib/money.ts` precision (zero float drift) and `src/lib/dates.ts` timezone conversion.
- [ ] Automated RLS smoke test proves unauthenticated and cross-user queries are rejected.

---

## Phase 2: Productivity (Tasks, Projects, Calendar & Dashboard v1)
**Goal:** Deliver complete daily execution workflows connecting tasks, projects, focus time tracking, unified scheduling, and Dashboard v1.

### Deliverables
- **Tasks Module (`src/modules/tasks/`):** CRUD, priorities, due/scheduled timestamps, List view, `@dnd-kit` Kanban board with fractional `position` persistence, Task Calendar view, subtasks, tags, projects (`ON DELETE SET NULL`), dependency cycle check, recurring task spawning on completion, and single-active-timer `time_entries` + global timer indicator.
- **Calendar Module (`src/modules/calendar/`):** Day / Week / Month views projecting `calendar_events` (with recurrence expansion + exceptions) + scheduled/due `tasks`, layer toggles, and schedule conflict warnings.
- **Dashboard v1 (`src/modules/dashboard/`):** Customizable `dashboard_layouts` widget ordering/visibility, Today's Tasks inline toggle, Upcoming Schedule, and Task KPI card.

### Acceptance Criteria
- [ ] Kanban drag-and-drop persists order across page reloads without position collisions.
- [ ] Starting a second focus timer prompts to switch/stop the active timer (matching partial unique index).
- [ ] Completing a recurring task creates its next scheduled instance automatically.
- [ ] Creating overlapping timed events or scheduled tasks displays a clear conflict warning.
- [ ] Vitest suites cover recurrence expansion, conflict overlap detection, and dependency cycle prevention.

---

## Phase 3: Personal Management (Finance, Habits, Goals & Dashboard v2)
**Goal:** Deliver precision financial tracking, compassionate habit tracking, goal hierarchy, and connect the full Life Graph into Dashboard v2.

### Deliverables
- **Finance Module (`src/modules/finance/`):** Multi-wallet accounts (archive instead of hard delete when transactions exist), atomic `record_transaction` & `create_account_transfer` RPCs, categories, monthly budgets with 80%/100% alert notifications, recurring transaction templates with idempotency keys, savings goals, debts, and Recharts cashflow/category analytics.
- **Habits Module (`src/modules/habits/`):** Routines (`Morning`, `Evening`, etc.), flexible frequencies (`daily`, `weekly_target`, `custom_days`), 1-click check-ins (`completed`, `partial`, `skipped_grace`), compassionate streak + 30-day rolling consistency engine, and contribution heatmap calendar.
- **Goals Module (`src/modules/goals/`):** Short/long-term goals, ordered milestones, cross-module links (`tasks.goal_id`, `habits.goal_id`, `savings_goals.goal_id`), automated progress rollups (`manual | milestones | tasks | savings`), and goal history.
- **Calendar & Dashboard v2:** Project habit schedules, recurring bills, and goal deadlines onto Calendar; enable Finance Pulse, Today's Habits, and Goal Progress widgets on `/dashboard`.

### Acceptance Criteria
- [ ] Transfers accurately update both wallet balances while excluding transfer rows from spending/income totals.
- [ ] Crossing budget thresholds inserts exactly one deduplicated notification per category/month/threshold.
- [ ] Habit streak calculation preserves streaks across rest days and available `grace_days_per_week`.
- [ ] Completing a task or adding savings automatically updates linked Goal progress %.
- [ ] Vitest tests verify fixed-precision money arithmetic, transfer atomicity, and compassionate streak edge cases.

---

## Phase 4: Intelligence (Gemini AI Assistant & Cross-Module Reports)
**Goal:** Integrate safe, grounded Gemini AI assistance and comprehensive cross-domain reporting.

### Deliverables
- **AI Module (`src/modules/ai/`):** Server-only `@google/genai` integration, 8 read-only session-scoped analytical tools, `propose_action` tool, `/api/ai/chat` SSE streaming route separating `Verified Account Data` from `AI Recommendations`, `/api/ai/proposals/[id]/confirm` and `/reject` endpoints (15m TTL), global right-side AI drawer + `/assistant` page, cached daily brief on `/dashboard`, and `ai_usage_logs` rate limits.
- **Reports Module (`src/modules/reports/`):** Cross-domain weekly/monthly trend charts (Productivity, Cashflow, Habit Consistency, Goal Velocity), period-over-period comparisons, and sanitized CSV/JSON export (`/api/reports/export`).

### Acceptance Criteria
- [ ] Client bundle inspection confirms `GEMINI_API_KEY` never leaks to browser JS.
- [ ] AI answers financial and habit questions citing exact verified DB figures in a distinct Verified Data Card.
- [ ] AI write proposals remain `pending` with zero DB side effects until explicit user confirmation; expired proposals return `410 Gone`.
- [ ] CSV export escapes formula prefixes (`=`, `+`, `-`, `@`) cleanly.

---

## Phase 5: Production Readiness, Testing & Deployment
**Goal:** Harden security, accessibility, performance, containerization, CI/CD, and portfolio presentation.

### Deliverables
- Comprehensive **Playwright E2E suite** (`tests/e2e/`): onboarding, task/Kanban/timer flow, atomic finance transfer + budget alert, habit check-in, calendar conflict check, AI proposal confirmation, and **2-user cross-tenant RLS isolation tests**.
- **Security & Performance Audit:** CSP & HTTP security headers verified, Lighthouse/Core Web Vitals review, WCAG AA contrast + keyboard (`Cmd+K`, Tab focus) audit across `375px`, `768px`, `1024px`, `1440px`.
- **Containerization & CI:** Production multi-stage `Dockerfile`, `docker-compose.yml`, `.github/workflows/ci.yml`, and polished root `README.md` embedding `docs/design/` portfolio mockups.

### Acceptance Criteria
- [ ] All Vitest unit/integration tests and Playwright E2E tests (including 2-user RLS isolation) pass.
- [ ] `docker compose up --build` boots cleanly and passes `/api/health`.
- [ ] GitHub Actions CI passes lint, typecheck, tests, build, and Docker verification.
- [ ] Zero console errors, zero mock production data, and 100% docs-to-code alignment.

---

## Risk Register & Mitigations

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Scope creep across 9 modules | High | High | Follow phase gates strictly; ship vertical working slices with zero speculative abstractions. |
| Cross-user data leakage (IDOR) | Medium | Critical | Enforce `FORCE ROW LEVEL SECURITY`, `(select auth.uid()) = user_id`, `SECURITY INVOKER` RPCs, and 2-user CI isolation tests. |
| AI hallucinating financial numbers | High | High | Never ask Gemini to remember/calculate balances; fetch aggregates via typed read tools and render raw JSON in separate Verified Data Cards. |
| Timezone & DST schedule bugs | Medium | Medium | Store local `DATE` for daily habits/ledger, `TIMESTAMPTZ` for instants, and test date-boundary utilities across DST transitions. |
| Docker local Supabase complexity | Medium | Low | Keep `docker-compose.yml` focused on the Next.js standalone app container connected to Supabase CLI (`supabase start`) or hosted Supabase. |
