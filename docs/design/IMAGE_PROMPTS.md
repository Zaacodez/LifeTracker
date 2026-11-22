# Portfolio Visual Mockups & Image Generation Prompts: LifeTracker

**Purpose:** Tracks the generation status of LifeTracker's six portfolio presentation mockups and provides complete, self-contained image-generation prompts aligned with the approved visual identity (`docs/UI_UX_GUIDELINES.md`).

---

## 1. Mockup & Showcase Banner Generation Status

All 6 core product mockups and 2 GitHub showcase promotional banners have been **generated at 2x Retina DPI** from live authenticated Chromium captures of the built LifeTracker application framed in custom Swiss-minimalist light SaaS studio templates and visually inspected for readability and zero clipping.

| # | Asset Name | Output Path | Status | Dimensions |
|---|---|---|---|---|
| 1 | Main Dashboard Showcase | `docs/design/dashboard/main-dashboard.png` | **Generated** | `1600×1040` @2x (also synced to `public/images/main-dashboard.png`) |
| 2 | Productivity & Task Management | `docs/design/modules/productivity-tasks.png` | **Generated** | `1600×1040` @2x |
| 3 | Personal Finance & Budgets | `docs/design/modules/personal-finance.png` | **Generated** | `1600×1040` @2x |
| 4 | Habits & Goals Workspace | `docs/design/modules/habits-goals.png` | **Generated** | `1600×1000` @2x side-by-side composite |
| 5 | AI Assistant & Confirmation Flow | `docs/design/modules/ai-assistant.png` | **Generated** | `1600×1040` @2x |
| 6 | Complete Application Overview (Hero Ad) | `docs/design/showcase/application-overview.png` | **Generated** | `1600×900` @2x |
| 7 | GitHub Social Preview Ad Card | `docs/design/showcase/github-social-preview.png` | **Generated** | `1280×640` @2x (GitHub Open Graph spec) |
| 8 | Architecture & Security Ad Banner | `docs/design/showcase/architecture-ad-banner.png` | **Generated** | `1600×450` @2x |

---

## 2. Shared Visual Style Bible (Use Across Every Prompt)

Every mockup must match `docs/design/dashboard/main-dashboard.png` for a cohesive portfolio suite:

- **Aesthetic:** Clean, modern, minimalist Swiss **LIGHT** SaaS desktop web application inspired by Linear, Stripe Dashboard, and Notion.
- **Framing:** Subtle minimalist desktop browser window centered with generous margin on a soft neutral `#EEF2F6` portfolio backdrop with whisper-soft elevation.
- **Brand Mark:** Small cobalt-blue (`#2563EB`) rounded-square icon containing a clean white geometric check-orbit glyph + `"LifeTracker"` wordmark in `#0F172A`.
- **Surfaces & Borders:** App canvas `#F8FAFC`; cards and sidebar pure white `#FFFFFF` with `1px solid #E2E8F0` hairline borders and `8px` rounded corners.
- **Color Palette:** Deep slate ink `#0F172A`, secondary text `#475569`, muted captions `#64748B`. Primary accent `#2563EB` cobalt blue strictly for active navigation and primary buttons. Semantic accents only: Emerald `#059669` (income / completed), Amber `#D97706` (warnings / approaching limit), Red `#DC2626` (overdue / exceeded).
- **Typography:** Crisp geometric sans-serif (`Plus Jakarta Sans` / `Inter` feel) paired with clean aligned tabular numerals (`JetBrains Mono` / `tabular-nums`) for all financial amounts, timers, percentages, and dates.
- **App Chrome (Mockups 2–5):**
  - Left Sidebar (`240px`, `#FFFFFF`, `1px` right border `#E2E8F0`): `LifeTracker` logo; nav items `Dashboard`, `Tasks`, `Calendar`, `Finance`, `Habits`, `Goals`, `Reports`; bottom `Settings` and user `Alex Morgan` (`AM` avatar).
  - Top Bar (`56px`, `#FFFFFF`, `1px` bottom border `#E2E8F0`): Left module title; right controls with search pill `Search or command… ⌘K`, primary button, bell icon, and `AI Assistant` button.
- **Strict Exclusions:** No dark mode, no purple or pink gradients, no neon glows, no glassmorphism, no floating blobs, no emoji icons (monochrome thin line icons only), and no garbled placeholder text.

---

## 3. Ready-to-Use Image Generation Prompts (Mockups 2–6)

### Prompt 2 — Productivity & Task Management (`docs/design/modules/productivity-tasks.png`)

```text
High-resolution 16:9 UI/UX SaaS product mockup of "LifeTracker", a minimalist Swiss light-mode personal life management desktop web app inspired by Linear, Stripe Dashboard, and Notion, framed inside a clean minimalist desktop browser window on a soft cool-neutral #EEF2F6 portfolio backdrop. Strictly light mode: #F8FAFC canvas, pure white #FFFFFF cards with 1px solid #E2E8F0 hairline borders, 8px rounded corners, subtle shadows, Plus Jakarta Sans and Inter-style crisp geometric typography, tabular numerals, thin monochrome line icons only, zero emojis, zero dark mode, zero purple gradients, zero glassmorphism.

Left Sidebar (240px, #FFFFFF): Cobalt #2563EB rounded-square icon + "LifeTracker" logo; nav links: Dashboard, "Tasks" (ACTIVE state with soft #EFF6FF pill background and #2563EB cobalt text), Calendar, Finance, Habits, Goals, Reports; bottom Settings and user "Alex Morgan" (AM circle avatar).
Top Header Bar (56px, #FFFFFF): Left title "Tasks"; right toolbar with search pill "Search or command… ⌘K", subtle active focus timer pill "00:24:18 • Design System Audit" with a small emerald #059669 dot and stop square icon, cobalt #2563EB button "+ New Task", notification bell, and bordered "AI Assistant" button.

Main Workspace (#F8FAFC):
- Toolbar row: Segmented view switcher ("Kanban" as active crisp white pill, "List", "Calendar") on the left; clean filter pills ("Project: Q4 Launch", "Priority: All", "Goal: Linked") on the right.
- 3 clean, balanced Kanban columns:
  1. "To Do (4)" containing crisp #FFFFFF task cards: "Draft onboarding tour copy" (Medium pill, Subtasks 1/3, Nov 24, Goal: Launch SaaS), "Audit mobile breakpoints" (High amber pill, Subtasks 0/4, Nov 25).
  2. "In Progress (3)" containing task cards: "Design System Audit" (Urgent red pill, active green timer badge "Running", Subtasks 3/4, Nov 22, Goal: Launch SaaS), "Configure RLS policies" (High pill, Subtasks 2/2, Nov 23).
  3. "Done (5)" containing completed cards with emerald checkmarks: "Finalize database schema" (Nov 20, Goal: Launch SaaS), "Set up Vitest currency tests" (Nov 21).
```

---

### Prompt 3 — Personal Finance & Budgets (`docs/design/modules/personal-finance.png`)

```text
High-resolution 16:9 UI/UX SaaS product mockup of "LifeTracker", a minimalist Swiss light-mode personal life management desktop web app inspired by Stripe Dashboard, Linear, and Notion, framed inside a clean minimalist desktop browser window on a soft #EEF2F6 backdrop. Strictly light mode: #F8FAFC canvas, #FFFFFF cards with 1px solid #E2E8F0 borders, 8px rounded corners, crisp tabular numerals for all currency values, thin monochrome line icons only, zero emojis, zero dark mode, zero purple gradients, zero glassmorphism.

Left Sidebar (240px, #FFFFFF): "LifeTracker" cobalt icon logo; nav items with "Finance" ACTIVE (#EFF6FF pill, #2563EB text), Dashboard, Tasks, Calendar, Habits, Goals, Reports; bottom Settings and "Alex Morgan" (AM).
Top Header Bar (56px, #FFFFFF): Title "Finance"; right search pill "Search or command… ⌘K", secondary bordered button "Transfer", primary cobalt #2563EB button "+ Log Transaction", bell icon, and "AI Assistant" button.

Main Workspace (#F8FAFC):
- Row 1 — 4 Wallet Summary Cards with aligned tabular numerals:
  1. "Checking Account": "$8,450.00" (Primary wallet)
  2. "High-Yield Savings": "$14,200.00" (+$600.00 this month in emerald #059669)
  3. "Cash Wallet": "$380.00"
  4. "Net Worth": "$23,030.00" (+4.2% vs Oct in emerald)
- Row 2 — 2-Column Split:
  - Left Card (~60%): "Income vs Spending (November)" clean Stripe-style bar/line chart with emerald #059669 Income bars and slate #475569 Expense bars across Weeks 1–4.
  - Right Card (~40%): "Monthly Budgets" horizontal progress bars: "Groceries ($432 / $600 • 72%)" cobalt bar, "Dining Out ($412 / $450 • 91%)" amber #D97706 warning bar with "Near Limit" pill, "Transport ($135 / $300 • 45%)" neutral slate bar.
- Row 3 — Full-Width Card "Recent Transactions" clean tabular ledger table (Date, Merchant, Category Pill, Wallet, Amount right-aligned):
  - "Nov 22 • Whole Foods Market • Groceries • Checking • -$84.20"
  - "Nov 21 • Savings Auto-Transfer • Transfer badge • Checking -> Savings • $500.00"
  - "Nov 20 • Freelance Retainer • Income • Checking • +$1,850.00" (emerald)
  - "Nov 19 • Blue Bottle Coffee • Dining Out • Checking • -$12.50"
```

---

### Prompt 4 — Habits & Goals Workspace (`docs/design/modules/habits-goals.png`)

```text
High-resolution 16:9 UI/UX SaaS product mockup of "LifeTracker", a minimalist Swiss light-mode personal life management desktop web app inspired by Linear, Notion, and Todoist, framed inside a clean minimalist desktop browser window on a soft #EEF2F6 backdrop. Strictly light mode: #F8FAFC canvas, #FFFFFF cards with 1px solid #E2E8F0 borders, 8px rounded corners, crisp geometric typography and tabular numbers, monochrome line icons only, zero emojis, zero dark mode, zero purple gradients, zero glassmorphism.

Left Sidebar (240px, #FFFFFF): "LifeTracker" cobalt logo; nav items with "Goals" ACTIVE (#EFF6FF pill, #2563EB text), Dashboard, Tasks, Calendar, Finance, Habits, Reports; bottom Settings and "Alex Morgan" (AM).
Top Header Bar (56px, #FFFFFF): Title "Goals & Habits"; right search pill "Search or command… ⌘K", cobalt #2563EB button "+ New Goal", bell icon, and "AI Assistant" button.

Main Workspace (#F8FAFC):
- Top Section ("Active Life Goals" — 3 Crisp Goal Cards side-by-side):
  1. "Emergency Fund ($14,200 / $18,000)" — 78% cobalt progress bar, "Finance • Savings-Linked", milestone checkmarks ("3-Month Runway ✓", "6-Month Buffer").
  2. "Ship LifeTracker Portfolio" — 65% progress bar, "Career • Task-Linked (13/20 tasks)", Target: Dec 15.
  3. "Run Half Marathon" — 82% emerald progress bar, "Health • Milestone-Linked", "10k Time Trial ✓", "16km Long Run ✓".
- Bottom Section ("Habit Consistency & Routines" card):
  - Header showing "Morning Routine" group + "30-Day Rolling Consistency: 89%" + subtle emerald pill "1 Grace Day Remaining This Week" (compassionate streak protection).
  - Clean habit rows with 1-click check-in pills, rolling consistency % (`92%`, `87%`, `95%`), streak label (`14d streak`), and clean 30-day crisp square contribution heatmap grids in subtle emerald shades (#ECFDF5, #A7F3D0, #059669) for habits: "Morning Run 5km", "Deep Work 90m", and "Read 20 Pages".
```

---

### Prompt 5 — AI Assistant & Two-Step Action Confirmation (`docs/design/modules/ai-assistant.png`)

```text
High-resolution 16:9 UI/UX SaaS product mockup of "LifeTracker", a minimalist Swiss light-mode personal life management desktop web app inspired by Linear, Stripe, and Raycast, framed inside a clean minimalist desktop browser window on a soft #EEF2F6 backdrop. Strictly light mode: #F8FAFC canvas, #FFFFFF panels with 1px solid #E2E8F0 borders, crisp sans-serif + tabular numbers, zero emojis, zero dark mode, zero purple/pink AI gradients, zero glowing blobs, zero glassmorphism.

Left Sidebar (240px, #FFFFFF): "LifeTracker" cobalt logo; Dashboard active; Tasks, Calendar, Finance, Habits, Goals, Reports; bottom Settings and "Alex Morgan".
Center-Left Area (dimmed/subtle main dashboard visible behind or split view) + Prominent Right-Hand "AI Assistant" Workspace Panel (~55% split view or full /assistant workspace):
- Conversation History Header: "AI Personal Assistant • Context: Finance & Tasks".
- User Message Bubble (subtle #F1F5F9 right-aligned): "How much did I spend this month and what should I focus on this week?"
- Assistant Response structured cleanly into 3 distinct, readable bordered cards inside #FFFFFF:
  1. Card 1 labeled with small shield icon "Verified Account Data" (1px #E2E8F0 border, #F8FAFC subtle fill):
     - Tabular 3-column mini-grid: "Nov Spending: $1,842.60" | "Top Category: Dining ($412.00 • 91% cap)" | "Due This Week: 4 High-Priority Tasks".
  2. Block 2 labeled "AI Analysis & Suggestions":
     - Clean readable text: "Dining spending is $38 away from your $450 monthly cap. Completing 'Finalize Q4 API Review' and 'Configure RLS Policies' unlocks 2 milestones on your Ship Portfolio goal."
  3. Card 3 with left 3px cobalt #2563EB accent border labeled "Proposed Action • Requires Confirmation":
     - Summary: "Schedule 2 Focus Blocks (Mon & Tue 9:00 AM) and set December Dining cap to $400.00"
     - Footer note "Expires in 15m" + secondary bordered "Dismiss" button and primary cobalt #2563EB "Confirm & Apply" button.
- Bottom chat input bar: "Ask about your finances, tasks, habits, or goals…" with send arrow button.
```

---

### Prompt 6 — Complete Application Overview Hero Showcase (`docs/design/showcase/application-overview.png`)

```text
High-resolution 16:9 editorial SaaS product launch presentation showcase for "LifeTracker", designed in the crisp clean minimalist style of Stripe, Linear, and Notion product announcements on a light studio backdrop (#F1F5F9 fading subtly to #FFFFFF). Strictly light mode UI, zero dark mode, zero neon glows, zero purple gradients, zero glassmorphism, crisp legible English typography.

Top Hero Header centered cleanly at top:
- Minimalist cobalt-blue (#2563EB) rounded-square icon + bold dark slate (#0F172A) wordmark "LifeTracker"
- Clean tagline directly beneath in #475569: "One platform to understand, organize, and improve your life."

Centered Visual Composition:
- Center foreground: Full crisp desktop browser window showing the LifeTracker Main Personal Dashboard ("Good morning, Alex", 4 KPI cards: Tasks Today 5/8, Monthly Balance $3,420.50, Habit Consistency 89%, Active Goals 68%, Today's Priority Tasks, Monthly Cashflow bar chart, AI Daily Brief).
- Symmetrically arranged, slightly recessed clean layered SaaS window previews framing the left and right edges with subtle crisp shadows and 1px #E2E8F0 borders:
  - Left upper: Productivity Kanban Board preview ("To Do", "In Progress", "Done", active focus timer)
  - Left lower: Habits & Goals consistency heatmap & goal progress rings/bars
  - Right upper: Personal Finance wallets & budget progress bars ($23,030.00 Net Worth)
  - Right lower: AI Assistant confirmation card ("Verified Account Data" + "Confirm & Apply" button)
Clean editorial SaaS product composition suitable for a GitHub README hero banner and software engineering portfolio.
```
