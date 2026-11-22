# System Architecture: LifeTracker

**Version:** 1.0  
**Architecture Style:** Modular Monolith (Next.js App Router + Supabase PostgreSQL)

---

## 1. Architectural Strategy & Rationale

LifeTracker is architected as a **domain-oriented modular monolith** inside a single Next.js TypeScript codebase backed by Supabase.

### Why Modular Monolith (and Not Microservices)
1. **Tight Relational Integrity:** LifeTracker's core differentiator is its cross-module Life Graph (`tasks -> goals`, `savings_goals -> goals`, `transactions -> budgets`, unified `calendar`). Joining and enforcing foreign-key + RLS constraints in one PostgreSQL database gives ACID guarantees without distributed sagas.
2. **Zero Network Hop Latency:** Server Components, Server Actions, and AI tools invoke domain module services directly in-process over a single user-authenticated Supabase client.
3. **Portfolio-Grade Maintainability:** Strict folder boundaries (`src/modules/<domain>`) prevent spaghetti imports while keeping local Docker builds, Vitest runs, and CI fast and deterministic.

---

## 2. High-Level System Architecture

```mermaid
flowchart LR
  subgraph Client["Browser Client (React 19 + Tailwind + shadcn/ui)"]
    UI["App Router Pages & Widgets"]
    TQ["TanStack Query Cache\n(Optimistic UI & Refetch)"]
    ZS["Zustand UI Store\n(Sidebar, Timer Bar, AI Drawer)"]
  end

  subgraph NextServer["Next.js Server Runtime (Node.js / Standalone Docker)"]
    MW["Middleware\n(Supabase SSR Session Refresh + Auth Guard)"]
    SA["Server Actions\n(Zod Validation + Domain Calls)"]
    API["Route Handlers\n(/api/ai/chat, /api/reports/export, /api/health)"]
    MOD["Domain Modules\n(auth, dashboard, tasks, finance, habits, goals, calendar, reports, settings)"]
    AI["AI Orchestrator (server-only)\nTool Registry + Proposal State Machine"]
  end

  subgraph External["Managed Services"]
    SB_AUTH["Supabase Auth\n(JWT + Cookies)"]
    SB_DB["Supabase PostgreSQL\n(Tables + RLS + Atomic RPCs)"]
    SB_ST["Supabase Storage\n(avatars, receipts buckets)"]
    GEMINI["Google Gemini API\n(@google/genai)"]
  end

  UI --> TQ
  UI --> ZS
  UI --> SA
  UI --> API
  MW --> SB_AUTH
  SA --> MOD
  API --> MOD
  API --> AI
  AI -->|"HTTPS + Server API Key"| GEMINI
  AI -->|"Session-Scoped Reads Only"| MOD
  MOD -->|"User JWT (RLS Enforced)"| SB_DB
  MOD -->|"Signed URLs / RLS Storage"| SB_ST
```

---

## 3. Repository & Codebase Structure

```text
LifeTracker/
├── .github/
│   └── workflows/
│       └── ci.yml                 # Lint, Typecheck, Vitest, Build, Playwright
├── docs/                          # Planning, Architecture, DB, Security & Design Assets
│   ├── design/                    # Portfolio visual mockups (PNG)
│   └── *.md                       # 8 Core Engineering Documents
├── supabase/
│   ├── config.toml                # Supabase CLI local configuration
│   ├── migrations/                # Ordered immutable SQL migrations + RLS + RPCs
│   └── seed.sql                   # Deterministic Demo Account seed script
├── src/
│   ├── app/
│   │   ├── (marketing)/           # Public landing page (/)
│   │   ├── (auth)/                # /login, /signup, /forgot-password, /reset-password
│   │   ├── onboarding/            # Guided 3-step profile setup
│   │   ├── (app)/                 # Authenticated shell (sidebar + topbar + AI drawer)
│   │   │   ├── dashboard/
│   │   │   ├── tasks/
│   │   │   ├── calendar/
│   │   │   ├── finance/
│   │   │   ├── habits/
│   │   │   ├── goals/
│   │   │   ├── assistant/
│   │   │   ├── reports/
│   │   │   └── settings/
│   │   └── api/
│   │       ├── auth/callback/route.ts
│   │       ├── ai/chat/route.ts
│   │       ├── ai/proposals/[id]/confirm/route.ts
│   │       ├── ai/proposals/[id]/reject/route.ts
│   │       ├── reports/export/route.ts
│   │       └── health/route.ts
│   ├── components/
│   │   ├── ui/                    # shadcn/ui base primitives
│   │   ├── layout/                # AppSidebar, TopBar, CommandPalette, MobileNav
│   │   └── shared/                # EmptyState, StatCard, MoneyDisplay, ConfirmDialog
│   ├── lib/
│   │   ├── supabase/              # client.ts, server.ts, middleware.ts, database.types.ts
│   │   ├── money.ts               # Integer minor-unit fixed-precision math & formatting
│   │   ├── dates.ts               # IANA timezone window & local YYYY-MM-DD helpers
│   │   ├── recurrence.ts          # Event/task/transaction recurrence math
│   │   ├── errors.ts              # Typed AppError & ActionResult helpers
│   │   ├── logger.ts              # Structured server logger (PII-scrubbed)
│   │   └── env.ts                 # Zod-validated environment variables (server/public split)
│   ├── stores/
│   │   └── ui-store.ts            # Zustand: sidebar collapsed, active timer state, AI drawer
│   └── modules/
│       ├── auth/
│       ├── dashboard/
│       ├── tasks/
│       ├── finance/
│       ├── habits/
│       ├── goals/
│       ├── calendar/
│       ├── ai/
│       ├── reports/
│       └── settings/
├── tests/
│   ├── unit/                      # Vitest domain logic tests
│   └── e2e/                       # Playwright flows & 2-user RLS isolation tests
├── Dockerfile
├── docker-compose.yml
└── next.config.ts
```

### 3.1 Internal Module Structure & Boundary Rules
Each folder under `src/modules/<domain>/` adheres to a consistent internal layout:
- `schema.ts`: Zod validation schemas and input DTO types (safe to import in Client Components).
- `types.ts`: Domain view models and TypeScript interfaces.
- `service.ts`: Pure business logic (streak calculation, goal progress calculation, conflict overlap detection, budget status derivation) — zero DB/network side effects, 100% unit testable with Vitest.
- `queries.ts`: Server-only Supabase read queries (`import 'server-only'`).
- `actions.ts`: `'use server'` Next.js Server Actions calling Zod validation, auth check, and `queries`/RPCs + `revalidatePath`.
- `components/`: Domain-specific React components.

**Dependency Rules:**
- `src/lib/*` may not import from `src/modules/*`.
- Feature modules (`tasks`, `finance`, `habits`, `goals`) must **not** import UI components from each other.
- Cross-module reads flow strictly upward through **aggregators** (`dashboard`, `calendar`, `reports`, `ai`) importing `queries.ts` or `service.ts` from leaf domain modules (`tasks`, `finance`, `habits`, `goals`).
- Only `src/modules/ai/` may import `@google/genai` or read `GEMINI_API_KEY`.

---

## 4. Request, Authentication & Data Flow

```mermaid
sequenceDiagram
  autonumber
  participant B as Browser
  participant MW as Next.js Middleware
  participant RSC as Server Component / Action
  participant DB as Supabase PostgreSQL (RLS)

  B->>MW: Request /dashboard or Server Action
  MW->>DB: Validate/Refresh JWT Cookie via @supabase/ssr
  alt Invalid / Expired Session
    MW-->>B: Redirect /login (or 401 for /api/*)
  else Valid Session
    MW->>RSC: Forward request with verified auth cookies
    RSC->>RSC: Verify supabase.auth.getUser() & Zod Input
    RSC->>DB: Query / RPC using User JWT Client
    Note over DB: PostgreSQL enforces RLS:<br/>(select auth.uid()) = user_id
    DB-->>RSC: Isolated User Rows Only
    RSC-->>B: Streamed RSC HTML or Typed ActionResult<T>
  end
```

---

## 5. Server Actions vs. Route Handlers Decision Matrix

| Interaction Type | Mechanism | Rationale |
|---|---|---|
| Standard CRUD mutations (create task, log expense, check-in habit, update profile, customize dashboard) | **Next.js Server Actions** (`actions.ts`) | Built-in CSRF origin checks, end-to-end TypeScript types, automatic `revalidatePath` integration, concise form/mutation ergonomics. |
| Initial page loads & tab queries | **React Server Components** (`page.tsx`) | Zero client bundle overhead for read queries; authenticates and fetches user timezone data on the server before paint. |
| Interactive list updates, optimistic Kanban drags, calendar window shifts | **TanStack Query + Server Actions** | Combines server-validated persistence with instant optimistic UI and background cache invalidation. |
| Streaming AI Chat (`POST /api/ai/chat`) | **Route Handler (SSE Stream)** | Server Actions cannot incrementally stream structured Server-Sent Events (`tool_result`, `delta`, `proposal`). |
| AI Proposal Execution (`POST /api/ai/proposals/[id]/confirm`) | **Route Handler** | Explicit REST endpoint with HTTP `409 Conflict` / `410 Gone` semantics for idempotent single-use proposal state transitions. |
| File downloads (`GET /api/reports/export`) | **Route Handler** | Streams `text/csv` or `application/json` with `Content-Disposition: attachment` headers. |
| OAuth / Magic Link Auth Callback & Healthcheck | **Route Handlers** | Standard HTTP GET endpoints required by Supabase Auth PKCE exchange and Docker/load-balancer probes. |

---

## 6. State Management Strategy

LifeTracker splits state strictly by ownership rather than putting everything in a global client store:
1. **Server State (Primary):** React Server Components hydrate initial page data; **TanStack Query** manages interactive client caching, optimistic toggles (tasks, habits), and window-based fetches (calendar range changes).
2. **Navigation & Filter State:** Stored in **URL Search Params** (`?view=kanban&project=uuid&month=2026-11`) so views are deep-linkable, survive refreshes, and work seamlessly with browser back/forward.
3. **Ephemeral Client UI State (Zustand `src/stores/ui-store.ts`):** Strictly restricted to three lightweight UI concerns:
   - Sidebar collapsed state (`boolean`)
   - AI Assistant slide-over drawer open state & active route context
   - Active Focus Timer display state (synced from server `time_entries WHERE ended_at IS NULL` on load)

---

## 7. Core Domain Engines

### 7.1 Fixed-Precision Money Engine (`src/lib/money.ts`)
- PostgreSQL persists all monetary columns as `NUMERIC(15,2)`.
- PostgREST/Supabase serializes `NUMERIC` as strings or finite decimals; all money parsing converts immediately to **integer minor units (cents)** via regex string splitting (`"123.45" -> 12345n / 12345`).
- No JavaScript `Number` floating-point multiplication or addition is ever performed on dollar/currency figures.
- Formatting uses `Intl.NumberFormat(locale, { style: 'currency', currency })` on converted decimal values.

### 7.2 Unified Calendar Projection & Conflict Engine
The Calendar module never duplicates tasks, habits, or recurring bills into `calendar_events`. Instead, `getCalendarWindow(userId, startUtc, endUtc, timezone)` queries and merges five normalized projection streams:
1. **`calendar_events`**: Base events plus expanded virtual occurrences of `recurrence_rule` within `[startUtc, endUtc]`, applying exception rows (`parent_event_id`) and skipping cancelled dates.
2. **`tasks`**: Tasks with `scheduled_start_at` (time-blocked) or `due_at` falling within the window.
3. **`habits`**: Scheduled daily/weekday habit blocks mapped to the user's preferred reminder time or routine slot.
4. **`recurring_transactions`**: Active templates whose `next_run_date` falls in the window (rendered as subtle `"Bill Due"` / `"Income Expected"` markers).
5. **`goals` & `goal_milestones`**: Target deadline badges on all-day slots.

**Conflict Detection (`detectScheduleConflicts`):** Runs before persisting any timed `calendar_event` or time-blocked `task`. An interval `[A_start, A_end)` conflicts with `[B_start, B_end)` iff:
`A_start < B_end && A_end > B_start` (excluding all-day items and the item's own ID during edits). Conflicts return structured overlap metadata so the UI warns the user cleanly rather than silently overwriting.

### 7.3 Compassionate Habit Consistency Engine (`src/modules/habits/service.ts`)
Rather than zeroing a streak on any missed day, habits evaluate progress per user-local calendar day:
- Each habit has `frequency_type` (`daily | weekly_target | custom_days`), `scheduled_days` (ISO weekdays `1..7`), and `grace_days_per_week` (`0..3`, default `1`).
- Valid day statuses in `habit_logs`: `completed`, `partial`, `skipped_grace`.
- **Primary Metric — Rolling 30-Day Consistency:** `(completed + 0.5 * partial) / scheduled_days_in_last_30_days * 100`.
- **Compassionate Streak:** Walks backward from today/yesterday across scheduled days; non-scheduled rest days are transparent (neither increment nor break); up to `grace_days_per_week` missed scheduled days (or explicit `skipped_grace` entries) within each ISO week preserve the active streak without incrementing it.

### 7.4 AI Tool-Calling & Two-Step Confirmation Flow

```mermaid
sequenceDiagram
  autonumber
  actor U as User
  participant UI as AI Drawer / /assistant
  participant API as POST /api/ai/chat
  participant GEM as Gemini API
  participant TOOLS as Read-Only Module Queries
  participant DB as PostgreSQL (RLS)

  U->>UI: "How much did I spend on dining & schedule 2 focus blocks?"
  UI->>API: POST message + conversationId
  API->>DB: Verify Session, Load User Limits (ai_usage_logs)
  API->>GEM: Send sanitized prompt + Allowlisted Tool Declarations
  GEM-->>API: Tool Call: get_spending_by_category(month="2026-11")
  API->>TOOLS: Execute with session user.id (never LLM param)
  TOOLS->>DB: Select scoped by auth.uid()
  DB-->>TOOLS: Exact NUMERIC sums & rows
  TOOLS-->>API: Verified JSON Summary
  API-->>UI: SSE event [tool_result] (renders Verified Data Card)
  API->>GEM: Provide Verified JSON + request narrative / proposal
  GEM-->>API: Tool Call: propose_action(create_calendar_blocks) + Narrative
  API->>DB: Insert ai_action_proposals (status="pending", expires_at=+15m)
  API-->>UI: SSE event [delta] (Narrative) + [proposal] (Confirm Card)
  U->>UI: Clicks "Confirm & Apply"
  UI->>API: POST /api/ai/proposals/{id}/confirm
  API->>DB: Verify ownership, pending status, TTL -> Execute Domain Action
  API-->>UI: Proposal confirmed + revalidate calendar/dashboard
```

---

## 8. Infrastructure, Deployment & Observability

### 8.1 Dual Database Provider & Containerization Strategy
- **Database Provider Switch (`DB_PROVIDER=auto | local | supabase`):**
  - `local` (and `auto` fallback when Supabase keys are unset): Uses Node 24's native `node:sqlite` (`src/lib/local-db/`) storing `.data/lifetracker.db` with WAL journaling, Edge-compatible Web Crypto HMAC-SHA256 HttpOnly session cookies, scrypt password hashing, auto-seeded Demo Account, strict tenant-scoping, and atomic SQLite transactions matching all 4 PostgreSQL financial RPCs. Enables instant zero-Docker local tryout.
  - `supabase` (and `auto` when `NEXT_PUBLIC_SUPABASE_URL` + `NEXT_PUBLIC_SUPABASE_ANON_KEY` are configured): Uses `@supabase/ssr` + PostgreSQL 15+ + `FORCE ROW LEVEL SECURITY` + `SECURITY INVOKER` RPCs.
- **Production App Container:** Multi-stage `Dockerfile` (`node:24-alpine`) producing `output: "standalone"` Next.js artifact running as non-root user `nextjs:nodejs`.
- **Local Development Trade-off:** Running the full self-hosted Supabase stack inside project Compose requires ~12 heavy containers (Kong, GoTrue, PostgREST, Realtime, Studio, Postgres, Meta, etc.). Instead, `docker-compose.yml` runs the standalone Next.js container with a persistent `/app/.data` volume for local SQLite or connects cleanly to **Supabase CLI (`npx supabase start`)** / hosted Supabase.

### 8.2 CI/CD Pipeline (GitHub Actions)
Every Pull Request and push to `main` executes:
1. `npm ci`
2. `npm run lint` & `npm run typecheck` (`tsc --noEmit`)
3. `npm run test` (Vitest unit + service + money/streak/AI-guard tests)
4. `npm run build` (Next.js production build verification)
5. `npx playwright test` (E2E flows + 2-user RLS isolation checks against test environment when configured)
6. Docker image build smoke check (`docker build .`)
