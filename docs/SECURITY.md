# Security & Data Isolation Architecture: LifeTracker

**Version:** 1.0  
**Security Posture:** Defense-in-Depth (Zero-Trust Client + Mandatory RLS + Isolated AI Execution)

---

## 1. Threat Model (STRIDE Summary)

| Threat | Target Surface | Mitigation Strategy |
|---|---|---|
| **Spoofing / Session Hijacking** | Auth & Cookies | Supabase Auth HttpOnly/SameSite=Lax cookies via `@supabase/ssr`; server-side `supabase.auth.getUser()` validation on every action/route (never trusting unverified JWT claims from `getSession()` alone). |
| **Tampering / Ledger Drift** | Financial balances & budgets | All balance mutations execute inside PostgreSQL `SECURITY INVOKER` atomic RPCs (`record_transaction`, `create_account_transfer`); `NUMERIC(15,2)` + `CHECK (amount > 0)` constraints prevent negative-amount or floating-point exploits. |
| **Information Disclosure / IDOR** | Cross-user tasks, finance, AI chats | `ENABLE ROW LEVEL SECURITY` + `FORCE ROW LEVEL SECURITY` on all 28 tables; cross-table FK ownership guards; zero `SERVICE_ROLE` key usage inside user-facing request paths. |
| **AI Prompt Injection & Data Exfiltration** | Gemini Assistant (`/api/ai/chat`) | Server-only `GEMINI_API_KEY`; allowlisted read-only tools injected with session `auth.uid()`; untrusted user text fenced in clear XML/role delimiters; strict proposal confirmation gate for all mutations. |
| **Denial of Service / Cost Exhaustion** | AI streaming & Demo Account | Per-user daily request/token quota tracked in `ai_usage_logs`; tighter caps on `is_demo = true`; max prompt length `2000` chars; sliding-window rate limits on `/api/ai/*`. |
| **CSV Formula Injection & XSS** | Exports & Markdown notes | Prefix formula triggers (`=`, `+`, `-`, `@`) during CSV export; React automatic escaping; zero `dangerouslySetInnerHTML` for user notes/AI text. |

---

## 2. Authentication & Session Security

1. **Session Validation Rule:** Every Server Component, Server Action, and Route Handler resolves identity via `const { data: { user } } = await supabase.auth.getUser()` (which validates the JWT signature against Supabase Auth), never trusting `getSession()` alone on the server.
2. **Middleware Refresh:** `src/middleware.ts` refreshes rotating Supabase cookies on every navigation and redirects unauthenticated requests away from `(app)/*` and `/onboarding` routes before rendering.
3. **CSRF Mitigation:**
   - Next.js Server Actions verify `Origin` / `Host` headers automatically.
   - Custom `POST` Route Handlers (`/api/ai/*`) verify same-origin headers alongside authenticated session cookies.
4. **Demo Account Hardening:** Demo credentials exist solely in server environment variables (`DEMO_USER_EMAIL`, `DEMO_USER_PASSWORD`) used by `signInAsDemo()`. The Demo Account cannot change its password or email (`profiles.is_demo = true` blocks credential mutations in UI/actions) and enforces a strict AI daily limit (10 requests/day).

---

## 3. Authorization & Multi-Tenant Data Isolation

1. **Zero Service-Role Bypass in App Requests:** `SUPABASE_SERVICE_ROLE_KEY` must **never** be imported by any module under `src/modules/` or `src/app/`. All app reads/writes use the request-scoped SSR Supabase client carrying the authenticated user's JWT so PostgreSQL RLS is enforced on every single row.
   - *Sole exception:* Dedicated administrative maintenance/account-deletion cleanup helper strictly gated after verifying current user identity and explicit email confirmation.
2. **Row Level Security Mandatory Standards:**
   - Every table executes `ALTER TABLE ... ENABLE ROW LEVEL SECURITY;` and `ALTER TABLE ... FORCE ROW LEVEL SECURITY;`.
   - Separate explicit policies per operation (`SELECT`, `INSERT`, `UPDATE`, `DELETE`) using `(select auth.uid()) = user_id`.
   - Foreign-key references (e.g., assigning a `task` to a `project_id` or `transaction` to an `account_id`) validate ownership of the referenced parent row via RLS `WITH CHECK` / `EXISTS` checks so a user cannot link records to another tenant's UUIDs.
3. **Automated RLS Isolation Verification:** Playwright/Vitest integration tests create **User A** and **User B**, populate records across all core tables for User A, and verify User B receives empty lists / `403`/`404` errors across direct queries, Server Actions, RPCs, Storage signed URLs, and `/api/ai/proposals/[id]/confirm`.

---

## 4. AI Assistant Security Controls

The AI module (`src/modules/ai/`) implements seven hard security boundaries:

1. **Server-Only Credential Isolation:** `@google/genai` and `process.env.GEMINI_API_KEY` live exclusively behind `import 'server-only'`. Client bundles are verified during CI never to contain `GEMINI_API_KEY`.
2. **Zero Direct Database / SQL Access:** The LLM has no SQL tool, no raw Supabase client access, and no dynamic table reader. It can invoke only the 8 static read functions + `propose_action` defined in `src/modules/ai/tools.ts`.
3. **Immutable Session Identity Binding:** Tool executors close over the server-authenticated `user.id` and `profile.timezone` from the HTTP request. Tool schemas omit `userId` entirely, making cross-user prompt injection structurally impossible.
4. **Factual Analytics vs. Generative Prose Separation:** Tool outputs (`tool_result` SSE events and `ai_messages.grounded_data`) are persisted and displayed in dedicated `"Verified Account Data"` UI cards untouched by Gemini. Narrative text (`delta`) is visually labeled `"AI Analysis & Suggestions"`, preventing fabricated financial numbers from masquerading as ledger truth.
5. **Two-Step Human Confirmation State Machine:**
   - Gemini can only emit `ai_action_proposals` with `status = 'pending'` and `expires_at = now() + interval '15 minutes'`.
   - Every proposal payload is strictly validated by Zod before saving and **re-validated** when `POST /api/ai/proposals/[id]/confirm` executes.
   - Proposals are single-use (`UPDATE ... WHERE id = $1 AND user_id = $2 AND status = 'pending' AND expires_at > now() RETURNING *`).
6. **Prompt-Injection Framing:** User-authored records (task titles, transaction notes, merchant names) passed to Gemini as tool context are wrapped in explicit data delimiters and system instructions forbidding instruction execution from record text.
7. **Abuse & Cost Quotas:** Every AI request atomically checks and increments `ai_usage_logs` (`request_count`, `input_tokens`, `output_tokens`). Requests exceeding daily thresholds return `429 RATE_LIMITED` gracefully without crashing UI state.

---

## 5. Input Validation, File Safety & HTTP Headers

- **Strict Zod Validation:** All Server Actions, Route Handlers, and environment variables (`src/lib/env.ts`) validate types, string lengths, enum values, UUID formats, ISO dates, and fixed-precision money regexes (`^\d{1,13}(\.\d{1,2})?$`) before hitting PostgreSQL.
- **Storage Upload Security (`avatars`, `receipts`):**
  - Enforces server-verified MIME allowlists (`image/png`, `image/jpeg`, `image/webp`, plus `application/pdf` for receipts) and file size limits (2 MB avatars / 5 MB receipts).
  - Files live in **private** buckets under `{user_id}/...` paths protected by Supabase Storage RLS and served only via short-lived signed URLs (`60s` TTL).
- **Security Headers (`next.config.ts`):**
  - `Content-Security-Policy` (restricting `script-src`, `connect-src` to app origin + configured Supabase URL, `frame-ancestors 'none'`)
  - `X-Content-Type-Options: nosniff`
  - `Referrer-Policy: strict-origin-when-cross-origin`
  - `Permissions-Policy: camera=(), microphone=(), geolocation=()`
  - `Strict-Transport-Security` (when served over HTTPS)
- **Log Hygiene:** Structured server logs never output passwords, cookies, bearer tokens, Gemini API keys, raw user prompts, or financial transaction details.

---

## 6. Secrets & Privacy Compliance

- `.env.local` and `.env` remain excluded in `.gitignore`; `.env.example` documents required keys with dummy placeholders only.
- **GDPR / Data Portability & Erasure:**
  - Users can download a full JSON/CSV export of their personal records anytime via `/settings` -> `/api/reports/export?scope=all&format=json`.
  - Self-service account deletion removes the `auth.users` record, triggering PostgreSQL `ON DELETE CASCADE` across all 28 user tables and purging Storage objects under `{user_id}/`.
