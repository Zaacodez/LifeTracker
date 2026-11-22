# User Flows & Information Architecture: LifeTracker

**Version:** 1.0  
**Scope:** Sitemap, Navigation System, Primary User Journeys, and Standard UI States

---

## 1. Information Architecture & Sitemap

```text
/                       -> Public Landing Page (Product Preview, Feature Overview, CTA + "Try Live Demo")
├── /login              -> Sign In (+ One-Click Demo Login)
├── /signup             -> Create Account
├── /forgot-password    -> Password Reset Request
├── /reset-password     -> Password Reset Confirmation
├── /onboarding         -> Guided Setup (Timezone, Base Currency, First Wallet, First Goal)
└── (App Shell — Authenticated)
    ├── /dashboard      -> Personal Command Center (KPIs, Today's Tasks & Habits, Cashflow, AI Daily Brief)
    ├── /tasks          -> Task & Project Management (List / Kanban / Task Calendar + Focus Timer)
    ├── /calendar       -> Unified Life Calendar (Day / Week / Month + Conflict Warnings)
    ├── /finance        -> Personal Finance (Wallets, Ledger, Budgets, Recurring, Savings, Debts)
    ├── /habits         -> Habit & Routine Tracker (Check-ins, 30d Consistency, Compassionate Streaks, Heatmaps)
    ├── /goals          -> Goals & Life Planning (Short/Long-Term, Milestones, Linked Tasks & Savings)
    ├── /assistant      -> Full-Screen AI Assistant Workspace (History, Verified Data Cards, Action Confirmations)
    ├── /reports        -> Cross-Module Reports & Analytics (+ CSV/JSON Export)
    └── /settings       -> Profile, Theme (Light/Dark), Localization, Notifications, Security & Data Export
```

---

## 2. Application Navigation Shell

- **Desktop Left Sidebar (`240px`, collapsible to `64px`):**
  - Top Brand Header (`LifeTracker` mark + collapse toggle).
  - Primary Items: `Dashboard`, `Tasks`, `Calendar`, `Finance`, `Habits`, `Goals`, `Reports`.
  - Bottom Section: `AI Assistant` shortcut, `Settings`, and User Profile menu (sign out / demo indicator).
- **Sticky Top Bar (`56px`):**
  - Left: Current page title / breadcrumb.
  - Center/Right: `Cmd+K` Command Palette search trigger, `+ Quick Add` menu (Task, Expense/Income, Habit Check-in, Event), `Notifications` bell popover (unread count badge), Active Focus Timer pill (when running), and `AI Assistant` drawer toggle.
- **Right Slide-Over AI Drawer (`400px` desktop / full-height sheet mobile):**
  - Opens over any workspace page without losing scroll or filter context, pre-seeded with the current module context (e.g., `"Finance"`).
- **Mobile Navigation (`< 768px`):**
  - Fixed bottom navigation bar with 5 core destinations (`Dashboard`, `Tasks`, `Finance`, `Habits`, `More` drawer for `Calendar`, `Goals`, `Reports`, `Assistant`, `Settings`) + floating/top Quick Add trigger.

---

## 3. Core User Flows

### Flow 1: First Visit, Demo Mode & Onboarding
```mermaid
flowchart TD
  A["Landing Page (/)"] --> B{"User Choice"}
  B -->|"Try Live Demo"| C["Server Action: Sign in to Seeded Demo Account"]
  C --> D["/dashboard (Pre-populated 90 days realistic data + Demo Banner)"]
  B -->|"Get Started / Sign Up"| E["/signup (Email + Password)"]
  E --> F["Auth Trigger Provisions Profile, Default Categories & Widgets"]
  F --> G["/onboarding Step 1: Timezone & Currency"]
  G --> H["Step 2: Optional Starter Wallet Balance"]
  H --> I["Step 3: Optional First Goal"]
  I --> J["Set onboarding_completed = true -> Redirect /dashboard"]
```

**UX Details:**
- Clicking **"Try Live Demo"** bypasses onboarding immediately and drops portfolio reviewers into `/dashboard` with a subtle dismissible top strip: *"Exploring Demo Workspace — AI calls capped daily; reset anytime in Settings."*
- Standard signups can skip optional Step 2 & 3 so onboarding takes under 25 seconds.

---

### Flow 2: Daily Dashboard Triage -> Task Execution -> Goal Progress
```mermaid
flowchart TD
  A["Open /dashboard"] --> B["Review AI Daily Brief + 4 KPI Cards"]
  B --> C["Toggle 'Today's Habits' & 'Today's Priority Tasks' inline"]
  C --> D["Click 'Focus' on high-priority task -> Starts single active Time Entry"]
  D --> E["Navigate to /tasks (Kanban View)"]
  E --> F["Drag task from 'To Do' -> 'In Progress' -> 'Done'"]
  F --> G{"Task linked to Goal (progress_mode='tasks')?"}
  G -->|"Yes"| H["Goal completion % recalculates automatically on /goals & /dashboard"]
  G -->|"No"| I["Update project task counters"]
```

**UX Details:**
- If another timer is already running when the user clicks `"Start Focus"` on a new task, a clean inline dialog asks whether to stop the active timer and switch—matching the database single-active-timer invariant.

---

### Flow 3: Personal Finance Entry, Budget Alert & Wallet Transfer
```mermaid
flowchart TD
  A["Open /finance or Quick Add (+ Expense)"] --> B["Select Wallet, Category, Amount, Date"]
  B --> C["Submit -> record_transaction RPC (Atomic Balance Update)"]
  C --> D{"Category Monthly Budget >= Threshold (e.g. 80% or 100%)?"}
  D -->|"Yes"| E["Insert deduplicated notification + show Amber/Red Budget Bar"]
  D -->|"No"| F["Show crisp updated ledger row & wallet card"]
  A2["Click 'Transfer Between Wallets'"] --> B2["Select From Wallet -> To Wallet + Amount"]
  B2 --> C2["create_account_transfer RPC (2 paired rows)"]
  C2 --> D2["Wallet balances update; Income/Expense analytics unchanged"]
```

---

### Flow 4: Habit Check-in & Compassionate Streak Flow
```mermaid
flowchart TD
  A["View /habits or Dashboard Habit Card"] --> B["Click Today's Check-in Button"]
  B --> C["States: Unlogged -> Completed -> Partial -> Grace Day"]
  C --> D{"Missed yesterday on a scheduled day?"}
  D -->|"Grace Day Available this ISO week"| E["Streak preserved; badge shows 'Streak Protected (Grace Used)'"]
  D -->|"No Grace Left"| F["Streak resets gently; 30-Day Rolling Consistency % remains front & center"]
```

---

### Flow 5: Unified Calendar Scheduling & Conflict Detection
```mermaid
flowchart TD
  A["Open /calendar (Week View)"] --> B["Toggle Layers: Events / Tasks / Habits / Bills / Deadlines"]
  B --> C["Click empty time slot or drag unscheduled task onto calendar"]
  C --> D["Client/Server checks overlap against timed events & scheduled tasks"]
  D --> E{"Overlap Found?"}
  E -->|"Yes"| F["Render non-blocking Conflict Warning Banner naming overlapping item"]
  F --> G["User chooses 'Adjust Time' or 'Schedule Anyway'"]
  E -->|"No"| H["Persist event or task scheduled_start_at / scheduled_end_at"]
```

---

### Flow 6: Grounded AI Assistant & Two-Step Action Confirmation
```mermaid
flowchart TD
  A["User opens AI Drawer or /assistant"] --> B["Submits natural-language prompt"]
  B --> C["Streaming SSE Response"]
  C --> D["Card 1: Verified Account Data (Exact tool JSON metrics)"]
  C --> E["Card 2: AI Suggestions & Analysis (Narrative)"]
  C --> F{"AI proposes state mutation (e.g. create 2 tasks / focus blocks)?"}
  F -->|"Yes"| G["Card 3: Pending Action Proposal (15m TTL)"]
  G --> H{"User Decision"}
  H -->|"Confirm & Apply"| I["POST /api/ai/proposals/{id}/confirm -> Executes Action & Revalidates UI"]
  H -->|"Dismiss"| J["POST /api/ai/proposals/{id}/reject -> Marks rejected; zero DB changes"]
```

---

## 4. Standard UI States Across All Modules

Every screen in LifeTracker implements four explicit states to ensure zero broken screens or silent failures:
1. **Loading State:** Layout-matched skeleton cards (`animate-pulse`, neutral `#E2E8F0`/`#F1F5F9` blocks) matching exact final card dimensions so `CLS < 0.05`.
2. **Empty State:** Centered crisp line icon (Lucide, never emoji), concise 1-sentence explanation, and single high-contrast primary CTA (`"Create your first wallet"`, `"Add your first habit"`).
3. **Error State:** Non-destructive inline alert banner or error card with human-readable message and `"Retry"` button (never exposes raw stack traces or SQL errors).
4. **Mutation Feedback:** Optimistic updates revert automatically on failed Server Actions with a descriptive error toast.
