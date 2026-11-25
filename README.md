<p align="right">
  <strong>English</strong> · <a href="README.id.md">Bahasa Indonesia</a>
</p>

<p align="center">
  <img src="docs/design/showcase/application-overview.png" alt="LifeTracker — AI Personal Life Management Platform Overview" width="100%" />
</p>

<h1 align="center">LifeTracker</h1>

<p align="center">
  <strong>One platform to understand, organize, and improve your life.</strong><br />
  Production-oriented, AI-powered personal life management SaaS uniting tasks, fixed-precision finances, compassionate habits, life goals, unified calendar scheduling, and a grounded Google Gemini assistant.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Next.js-15%20App%20Router-0F172A?style=flat-square&logo=nextdotjs&logoColor=white" alt="Next.js 15" />
  <img src="https://img.shields.io/badge/React-19-2563EB?style=flat-square&logo=react&logoColor=white" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-Strict-1D4ED8?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript Strict" />
  <img src="https://img.shields.io/badge/Tailwind%20CSS-v4-0284C7?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS v4" />
  <img src="https://img.shields.io/badge/Supabase-28--Table%20Forced%20RLS-059669?style=flat-square&logo=supabase&logoColor=white" alt="Supabase RLS" />
  <img src="https://img.shields.io/badge/Local%20DB-Zero--Docker%20SQLite-475569?style=flat-square&logo=sqlite&logoColor=white" alt="Local SQLite" />
  <img src="https://img.shields.io/badge/AI-Grounded%20Gemini%20API-2563EB?style=flat-square&logo=googlegemini&logoColor=white" alt="Google Gemini AI" />
  <img src="https://img.shields.io/badge/Tests-36%2F36%20Vitest%20%2B%20Playwright-059669?style=flat-square&logo=vitest&logoColor=white" alt="Tests Passing" />
</p>

<p align="center">
  <a href="#product-showcase">Product Showcase</a> ·
  <a href="#architecture--security">Architecture &amp; Security</a> ·
  <a href="#core-modules--connected-life-graph">Core Modules</a> ·
  <a href="#quick-start">Quick Start</a> ·
  <a href="#verification--testing">Testing</a> ·
  <a href="#engineering-documentation">Docs</a>
</p>

---

## Why LifeTracker?

Most personal tools fracture daily life into isolated CRUD silos: tasks in one app, budgets in a spreadsheet, habits in a phone widget, and goals in a forgotten note. **LifeTracker** connects all nine modules onto a single relational life graph—so completing a task advances a milestone, logging a transaction updates wallet balances and triggers budget alerts, and the AI assistant reasons across real, session-verified account metrics rather than hallucinated numbers.

---

## Product Showcase

### 1. Daily Dashboard & Life Pulse
Timezone-aware greeting, live task completion, fixed-precision net monthly cashflow (`$3,420.50` across `$23,030.00` net wallets), rolling 30-day habit consistency, customizable widgets (`dashboard_layouts`), and a cached AI Daily Brief that separates **Factual Summary** from **Suggestions**.

![LifeTracker Main Dashboard](docs/design/dashboard/main-dashboard.png)

### 2. Productivity Workspace — Kanban, Projects & Focus Timer
Drag-and-drop Kanban board (`@dnd-kit`) with fractional ordering, List and Schedule views, subtasks, goal links, dependency cycle validation, and a persistent single-active focus timer synchronized across the top bar (`time_entries`).

![LifeTracker Productivity & Kanban](docs/design/modules/productivity-tasks.png)

### 3. Personal Finance — Fixed-Precision Ledger, Budgets & Transfers
Multi-wallet accounting backed by PostgreSQL `NUMERIC(15,2)` and integer cents arithmetic (zero floating-point currency math), atomic RPC balance mutations (`record_transaction`, `create_account_transfer`), Recharts weekly cashflow, category breakdown, recurring templates, savings goals, and debt tracking.

![LifeTracker Personal Finance](docs/design/modules/personal-finance.png)

### 4. Habits & Goals Ecosystem — Compassionate Streaks & Multi-Mode Rollups
Side-by-side connection between daily routines and long-term outcomes: 30-day contribution heatmaps with weekly grace days that protect sustainable momentum, paired with short-term and long-term goals supporting `manual`, `milestones`, `tasks`, and `savings` auto-progress modes.

![LifeTracker Habits & Goals](docs/design/modules/habits-goals.png)

### 5. Grounded AI Personal Assistant — Verified Facts & Two-Step Confirmation
Server-only Google Gemini (`@google/genai`) streaming assistant backed by 8 session-scoped read tools. Verified database rows render inside a **Verified Account Data** card distinct from AI prose, and every proposed write action is persisted to `ai_action_proposals` (15-minute TTL) requiring explicit **Confirm & Apply** approval.

![LifeTracker Grounded AI Assistant](docs/design/modules/ai-assistant.png)

---

## Architecture & Security

<p align="center">
  <img src="docs/design/showcase/architecture-ad-banner.png" alt="LifeTracker Architecture — Forced RLS, Fixed-Precision Atomic Ledger, and Grounded Human-Confirmed AI" width="100%" />
</p>

- **Modular Monolith (`src/modules/*`):** Every domain separates Zod validation (`schema.ts`), pure business rules (`service.ts`), server-only reads (`queries.ts`), authenticated Server Actions (`actions.ts`), and modular UI (`components/`).
- **Defense-in-Depth Multi-Tenant Isolation:** All 28 PostgreSQL tables enforce both `ENABLE ROW LEVEL SECURITY` and `FORCE ROW LEVEL SECURITY` scoped to `(select auth.uid()) = user_id` with cross-table foreign-key ownership checks. `SUPABASE_SERVICE_ROLE_KEY` is never used in user request paths.
- **Dual Database Backend (`DB_PROVIDER=auto|local|supabase`):** Run immediately with Node 24's built-in `node:sqlite` (`.data/lifetracker.db`) with HMAC-signed `HttpOnly` sessions and atomic `BEGIN IMMEDIATE` money transactions—or switch seamlessly to Supabase PostgreSQL + RLS via environment config.
- **Safe AI Execution:** `GEMINI_API_KEY` stays strictly server-side (`server-only`). Tool handlers bind identity from the verified session (never trusting client `userId` or raw SQL), apply strict Zod validation, and gate mutations behind human confirmation.

---

## Core Modules & Connected Life Graph

| Module | Route | Key Capabilities |
|---|---|---|
| **Personal Dashboard** | `/dashboard` | Timezone-aware greeting, 4 live KPI cards, inline task & habit check-offs, Recharts cashflow pulse, budget watchlist, cached AI Daily Brief, customizable widget layout (`dashboard_layouts`). |
| **Tasks & Productivity** | `/tasks` | Kanban drag-and-drop (`@dnd-kit`), List & Schedule views, subtasks, tags, projects, dependency cycle detection, recurring task spawning, single-active focus timer bar (`time_entries`). |
| **Unified Calendar** | `/calendar` | Day, Week, and Month views projecting 5 layers (`calendar_events` + recurrences/exceptions, scheduled `tasks`, `habits`, recurring `bills`, and `goals`/milestones) with overlap conflict warnings. |
| **Personal Finance** | `/finance` | Multi-wallet ledger, exact `NUMERIC(15,2)` + integer cents math, atomic RPC transactions & transfers, monthly budgets with automated threshold notifications, recurring templates (idempotent), savings goals, and debts. |
| **Habits & Routines** | `/habits` | Flexible daily/custom/weekly frequencies, routines (`Morning`, `Evening`), 30-day rolling consistency %, contribution heatmap, and compassionate grace-day streaks that respect rest days. |
| **Goals & Life Planning** | `/goals` | Short-term & long-term goals, ordered milestones, automatic progress rollups across `manual`, `milestones`, `tasks`, and `savings` modes. |
| **AI Personal Assistant** | `/assistant` & Global Drawer | Server-only Gemini (`@google/genai`) streaming SSE copilot using 8 allowlisted session-scoped read tools, visually separating **Verified Account Data** from **AI Suggestions**, plus a two-step **Confirm & Apply** state machine (`ai_action_proposals`, 15m TTL). |
| **Reports & Analytics** | `/reports` | 6-month cashflow trends, spending mix, focus hours, habit consistency, goal velocity, and formula-injection-sanitized CSV & full JSON exports (`/api/reports/export`). |
| **Settings & Personalization** | `/settings` | Profile, IANA timezone, locale, base currency, Light (default) / Dark / System theme, notification controls, data export, and account security. |

---

## Tech Stack

| Layer | Technologies |
|---|---|
| **Frontend** | Next.js 15 (App Router), React 19, TypeScript (`strict`, `noUncheckedIndexedAccess`), Tailwind CSS v4, Radix / shadcn UI primitives, Lucide icons, Recharts, `@dnd-kit`, TanStack Query, Zustand |
| **Backend & Validation** | Next.js Server Actions & Route Handlers, Zod, `server-only` boundaries |
| **Database & Auth** | Supabase (PostgreSQL 15+, `@supabase/ssr`, Private Storage, Forced RLS) **+** Built-in Local SQLite (`node:sqlite`, scrypt + HMAC-SHA256 `HttpOnly` sessions) |
| **AI Copilot** | Google Gemini API (`@google/genai`, SSE streaming, session-scoped tool calling) |
| **Testing & DevOps** | Vitest (unit, security & RLS migration audits), Playwright (E2E & 2-user isolation), Multi-stage Docker + Docker Compose, GitHub Actions CI |

---

## Quick Start

LifeTracker supports two database backends controlled by `DB_PROVIDER`:
- **Local SQLite (`DB_PROVIDER=local` or `auto` fallback):** Uses Node 24's built-in `node:sqlite` (`.data/lifetracker.db`) with zero Docker and zero cloud signup required—ideal for instant evaluation and recruiter demos.
- **Supabase PostgreSQL (`DB_PROVIDER=supabase` or `auto` when keys are configured):** Full PostgreSQL 15+, Supabase Auth, Storage, and mandatory `FORCE ROW LEVEL SECURITY`.

### Option 1: Instant Local Tryout (Zero Docker, Built-In Local SQLite)

**Windows one-click launcher:** Double-click [`start-local.bat`](start-local.bat) (installs dependencies on first run, initializes `.data/lifetracker.db`, starts the dev server, and opens the browser).

**Or via terminal (macOS / Linux / Windows):**
```bash
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) and click **Try Live Demo** (`demo@lifetracker.app` / `LifeTrackerDemo!2026`, pre-seeded with realistic tasks, wallets, budgets, 30-day habits, and goals) or **Get Started Free** to create a fresh local account.

### Option 2: Supabase PostgreSQL (Local Supabase CLI or Hosted)

```bash
cp .env.example .env.local
```

Set `DB_PROVIDER=supabase`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and optionally `GEMINI_API_KEY`.

With local Supabase CLI (requires Docker):
```bash
npx supabase start
npx supabase db reset
npm run dev
```

Or run `supabase/migrations/0001_initial_schema.sql` through `0004_storage.sql` (plus optional `supabase/seed.sql`) inside your hosted Supabase SQL Editor.

### Option 3: Docker Compose

```bash
docker compose up --build
```

Health check endpoint: `GET http://localhost:3000/api/health`.

---

## Verification & Testing

```bash
npm run typecheck   # Strict TypeScript validation
npm run lint        # ESLint Next.js & TypeScript rules
npm run test        # Vitest unit, currency precision, Local SQLite & RLS migration audit suites (36/36)
npm run build       # Production Next.js standalone build
npm run test:e2e    # Playwright E2E & 2-user cross-tenant isolation tests
```

---

## Engineering Documentation

- [Product Requirements Document (`docs/PRD.md`)](docs/PRD.md)
- [System Architecture (`docs/ARCHITECTURE.md`)](docs/ARCHITECTURE.md)
- [Database Schema & RLS (`docs/DATABASE_SCHEMA.md`)](docs/DATABASE_SCHEMA.md)
- [User Flows & Information Architecture (`docs/USER_FLOWS.md`)](docs/USER_FLOWS.md)
- [API & Server Actions Design (`docs/API_DESIGN.md`)](docs/API_DESIGN.md)
- [Security Architecture (`docs/SECURITY.md`)](docs/SECURITY.md)
- [Development Roadmap (`docs/DEVELOPMENT_ROADMAP.md`)](docs/DEVELOPMENT_ROADMAP.md)
- [UI/UX Design Guidelines (`docs/UI_UX_GUIDELINES.md`)](docs/UI_UX_GUIDELINES.md)
- [Portfolio Visual Assets & Specifications (`docs/design/IMAGE_PROMPTS.md`)](docs/design/IMAGE_PROMPTS.md)
