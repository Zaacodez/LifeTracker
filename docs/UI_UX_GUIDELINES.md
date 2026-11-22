# UI/UX Design System & Guidelines: LifeTracker

**Version:** 1.0  
**Design Direction:** Minimalist Swiss Light SaaS (Inspired by Linear, Notion, Stripe Dashboard, Todoist, and Raycast)

---

## 1. Visual Philosophy & Core Principles

LifeTracker is designed for daily personal clarity, not visual spectacle. Every screen balances high information density with calm breathing room.

### Design Pillars
1. **Calm Neutral Light Default:** Crisp `#F8FAFC` canvas paired with pure `#FFFFFF` cards and hairline `1px solid #E2E8F0` borders rather than heavy shadows or tinted backdrops.
2. **Restrained Semantic Color:** Cobalt blue (`#2563EB`) signals primary actions and active navigation. Emerald (`#059669`), Amber (`#D97706`), and Red (`#DC2626`) appear strictly for status semantics (income/done, warnings, overdue/errors).
3. **Typography-Driven Hierarchy:** `Plus Jakarta Sans` handles UI readability while `JetBrains Mono` with `font-variant-numeric: tabular-nums` ensures aligned financial figures, timers, and dates.
4. **Zero AI-Slop:** No purple/pink gradients, no neon glows, no glassmorphism blur cards, no emoji icons in app chrome, and no decorative charts lacking actionable value.

---

## 2. Portfolio Design Mockups & Showcase Banners

> All six core product mockups and two GitHub showcase banners under `docs/design/` are **generated and visually verified** at 2x Retina DPI directly from the live LifeTracker UI framed in cohesive Swiss-minimalist light SaaS presentation chrome.

| Asset | File Path | Status | Format |
|---|---|---|---|
| Application Overview Hero Ad | [`docs/design/showcase/application-overview.png`](./design/showcase/application-overview.png) | **Generated** | `1600×900` @2x PNG |
| GitHub Social Preview Ad Card | [`docs/design/showcase/github-social-preview.png`](./design/showcase/github-social-preview.png) | **Generated** | `1280×640` @2x PNG |
| Architecture & Security Ad Banner | [`docs/design/showcase/architecture-ad-banner.png`](./design/showcase/architecture-ad-banner.png) | **Generated** | `1600×450` @2x PNG |
| Main Personal Dashboard | [`docs/design/dashboard/main-dashboard.png`](./design/dashboard/main-dashboard.png) | **Generated** | `1600×1040` @2x PNG |
| Productivity & Tasks Kanban | [`docs/design/modules/productivity-tasks.png`](./design/modules/productivity-tasks.png) | **Generated** | `1600×1040` @2x PNG |
| Personal Finance & Budgets | [`docs/design/modules/personal-finance.png`](./design/modules/personal-finance.png) | **Generated** | `1600×1040` @2x PNG |
| Habits & Goals Workspace | [`docs/design/modules/habits-goals.png`](./design/modules/habits-goals.png) | **Generated** | `1600×1000` @2x PNG |
| AI Assistant & Confirmation | [`docs/design/modules/ai-assistant.png`](./design/modules/ai-assistant.png) | **Generated** | `1600×1040` @2x PNG |

![LifeTracker Application Overview](./design/showcase/application-overview.png)

*(Full visual style bible and standalone prompt specifications are archived in [IMAGE_PROMPTS.md](./design/IMAGE_PROMPTS.md).)*

---

## 3. Three-Layer Design Token Architecture

### 3.1 Color Tokens (Light Default & Dark Mode)

| Semantic Role | CSS Variable | Light Mode (Default) | Dark Mode | Contrast / Usage Notes |
|---|---|---|---|---|
| **App Canvas** | `--bg-canvas` | `#F8FAFC` | `#0B0F17` | Page backdrop |
| **Elevated Surface / Card** | `--bg-surface` | `#FFFFFF` | `#111827` | Cards, modals, sidebar, topbar |
| **Subtle Fill / Muted** | `--bg-subtle` | `#F1F5F9` | `#1E293B` | Hover states, table headers, skeleton base |
| **Hairline Border** | `--border-default` | `#E2E8F0` | `#273244` | `1px` crisp structural dividers |
| **Primary Ink** | `--text-primary` | `#0F172A` | `#F8FAFC` | Headings, primary values (Contrast > 15:1) |
| **Secondary Ink** | `--text-secondary` | `#475569` | `#CBD5E1` | Body labels, metadata (Contrast >= 6.5:1) |
| **Muted Ink** | `--text-muted` | `#64748B` | `#94A3B8` | Captions, placeholders (Contrast >= 4.6:1 AA) |
| **Primary Brand Accent** | `--accent-primary` | `#2563EB` | `#3B82F6` | Primary CTAs, focus rings, active nav pill |
| **Primary Subtle Tint** | `--accent-subtle` | `#EFF6FF` | `#172554` | Active sidebar item background |
| **Positive / Success** | `--status-positive` | `#059669` | `#10B981` | Income, completed goals, streak check-ins |
| **Warning** | `--status-warning` | `#D97706` | `#F59E0B` | Budget >= 80%, schedule conflicts, grace used |
| **Danger / Destructive** | `--status-danger` | `#DC2626` | `#EF4444` | Budget >= 100%, overdue items, delete confirm |

---

## 4. Typography & Numeric Precision

- **UI Font:** `Plus Jakarta Sans` (`next/font/google`), weights `400`, `500`, `600`, `700`.
- **Mono / Data Font:** `JetBrains Mono` (`next/font/google`), weights `400`, `500`, `600`.
- **Mandatory Numeric Rule:** Every currency amount, balance, KPI value, percentage badge, duration timer, and date column applies `font-mono tabular-nums` so digits align vertically without layout jitter.

| Token | Size / Line-Height | Weight | Tracking | Usage |
|---|---|---|---|---|
| `text-page-title` | `24px / 32px` (`1.5rem`) | `600` | `-0.02em` | Greeting & module headers |
| `text-section` | `16px / 24px` (`1rem`) | `600` | `-0.01em` | Card headers |
| `text-kpi` | `24px / 30px` (`1.5rem`) | `600` | `-0.02em` | Top KPI metric numbers (`tabular-nums`) |
| `text-body` | `14px / 20px` (`0.875rem`) | `400` | `0` | Standard UI text, lists, tables |
| `text-label` | `13px / 18px` (`0.8125rem`) | `500` | `0` | Form labels, nav links, buttons |
| `text-caption` | `12px / 16px` (`0.75rem`) | `500` | `0.01em` | Helper text, timestamps, badges |

---

## 5. Spacing, Radius & Elevation

- **Base Grid:** `4px` (`4, 8, 12, 16, 20, 24, 32, 48px`).
- **Card Padding:** `16px` compact (`p-4`) on high-density widgets; `20px` (`p-5`) on standard workspace cards; `16px` (`gap-4`) grid gutters.
- **Border Radius:**
  - Cards & Panels: `8px` (`rounded-lg`) — never oversized `20px+` bubbly cards.
  - Buttons, Inputs, Selectors: `6px` (`rounded-md`).
  - Status Pills & Tags: `9999px` (`rounded-full`) or `6px`.
- **Elevation:**
  - Cards rely on `1px solid var(--border-default)` + optional `shadow-[0_1px_2px_rgba(15,23,42,0.04)]`.
  - Popovers, Command Palette (`Cmd+K`), and Modals use crisp subtle drop shadow (`0 10px 25px -5px rgba(15,23,42,0.08)`).

---

## 6. Component & Pattern Specifications

- **Icons:** Strictly **Lucide React** (`strokeWidth={1.75}`, `16px` inline / `18px` nav / `20px` empty states). Never use raw Unicode emojis in navigation, buttons, or badges.
- **Buttons:** Primary (`bg-[#2563EB] text-white hover:bg-[#1D4ED8]`), Secondary (`bg-white border border-slate-200 hover:bg-slate-50`), Ghost, Destructive. Minimum touch target `36px` desktop, `44px` on mobile touch actions.
- **Forms & Validation:** Visible labels above inputs (never placeholder-only labels); inline Zod error message directly beneath invalid fields; optimistic submit disabling with subtle spinner.
- **Data Tables & Ledgers:** Fixed `44px` row height, subtle row hover `#F8FAFC`, right-aligned tabular money columns, sticky column headers.
- **AI Factual vs. Suggestion Cards:**
  - **Verified Account Data Card:** Bordered `#E2E8F0` neutral card with database/shield icon and label `"Verified Account Data"` showing raw tool JSON metrics.
  - **AI Recommendation Block:** Clean prose clearly badged `"AI Analysis"`.
  - **Action Proposal Card:** Left `3px` cobalt accent border, explicit summary of what will change, `"Expires in 15m"` caption, and two buttons: `Dismiss` (secondary) and `Confirm & Apply` (primary).

---

## 7. Data Visualization Standards (Recharts)

- **Line & Area Charts:** Crisp `2px` stroke width, subtle horizontal dashed gridlines (`#E2E8F0`), zero heavy rainbow fills.
- **Bar Charts:** `4px` top radius (`radius={[4, 4, 0, 0]}`), max 2–3 muted series per chart (`#059669` Income, `#475569` Expense, `#2563EB` Target).
- **Tooltips:** Custom white `#FFFFFF` tooltip with `1px solid #E2E8F0` border, tabular currency formatting, and clear date labels.
- **Accessibility:** Never rely on color alone—pair trend directions with numeric deltas/icons (`+12%`, `91% Warning`).

---

## 8. Responsive Breakpoints, Accessibility & Motion

- **Verified Viewports:** `375px` (mobile bottom bar + stacked cards), `768px` (tablet compact sidebar / drawer), `1024px` (laptop), `1440px` (desktop max content width `1400px` centered).
- **Keyboard & Focus:** Global `Cmd+K` / `Ctrl+K` command palette; visible `2px solid #2563EB` `outline-offset-2` focus rings on keyboard focus (`:focus-visible`); `Escape` dismisses modals and drawers.
- **Motion Discipline:** Micro-interactions (`hover`, tab transitions, drawer slides) run `150ms–220ms` `cubic-bezier(0.16, 1, 0.3, 1)`. Wrap all animations with `@media (prefers-reduced-motion: reduce)` fallbacks.

---

## 9. Explicit Anti-Patterns Checklist

- [ ] No purple/indigo AI aura gradients or neon glows.
- [ ] No frosted glassmorphism over cluttered backgrounds.
- [ ] No oversized rounded cards (`> 12px` radius) or heavy drop shadows.
- [ ] No emoji icons in UI labels, navigation, or stat cards.
- [ ] No unaligned proportional fonts for currency or timers.
- [ ] No decorative charts without decision-making utility.
