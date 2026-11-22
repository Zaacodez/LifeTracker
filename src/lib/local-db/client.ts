import "server-only";
import crypto from "node:crypto";
import type { DatabaseSync, SQLInputValue } from "node:sqlite";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  addCents,
  centsToDecimalString,
  parseMoneyToCents,
  parseSignedMoneyToCents,
  percentageOf,
  subtractCents,
} from "@/lib/money";
import type { Database } from "@/lib/supabase/database.types";
import { ALLOWED_LOCAL_TABLES, BOOLEAN_COLUMNS, JSON_COLUMNS } from "./schema";
import { LOCAL_SESSION_COOKIE, signLocalSessionToken, verifyLocalSessionToken } from "./session";
import { hashPassword, provisionNewLocalUser, verifyPassword } from "./sqlite";

const IDENTIFIER_REGEX = /^[a-z_][a-z0-9_]*$/;

function assertValidTable(table: string): string {
  if (!ALLOWED_LOCAL_TABLES.has(table)) {
    throw new Error(`Disallowed table "${table}"`);
  }
  return table;
}

function assertValidColumn(column: string): string {
  if (!IDENTIFIER_REGEX.test(column)) {
    throw new Error(`Invalid SQL column identifier "${column}"`);
  }
  return column;
}

function serializeValue(column: string, value: unknown): SQLInputValue {
  if (value === undefined || value === null) return null;
  if (BOOLEAN_COLUMNS.has(column) || typeof value === "boolean") {
    return value ? 1 : 0;
  }
  if (JSON_COLUMNS.has(column) || typeof value === "object") {
    return JSON.stringify(value);
  }
  if (typeof value === "number" || typeof value === "string") {
    return value;
  }
  return String(value);
}

function deserializeRow(raw: Record<string, unknown> | undefined): Record<string, unknown> | null {
  if (!raw) return null;
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(raw)) {
    if (value === null || value === undefined) {
      out[key] = null;
    } else if (BOOLEAN_COLUMNS.has(key)) {
      out[key] = value === 1 || value === true;
    } else if (JSON_COLUMNS.has(key) && typeof value === "string") {
      try {
        out[key] = JSON.parse(value);
      } catch {
        out[key] = value;
      }
    } else {
      out[key] = value;
    }
  }
  return out;
}

export type LocalCookieAdapter = {
  get(name: string): string | undefined;
  set(name: string, value: string, maxAgeSeconds: number): void;
  delete(name: string): void;
};

type FilterClause = {
  sql: string;
  params: SQLInputValue[];
};

type QueryResult<T = unknown> = {
  data: T | null;
  error: { message: string } | null;
};

class LocalQueryBuilder {
  private readonly table: string;
  private mode: "select" | "insert" | "update" | "upsert" | "delete" = "select";
  private selectCols = "*";
  private wantReturn = false;
  private singleMode: "none" | "single" | "maybeSingle" = "none";
  private payloadRows: Array<Record<string, unknown>> = [];
  private updatePatch: Record<string, unknown> = {};
  private onConflictCols: string[] = [];
  private filters: FilterClause[] = [];
  private orders: Array<{ column: string; ascending: boolean }> = [];
  private limitVal: number | null = null;

  constructor(
    private readonly db: DatabaseSync,
    table: string,
    private readonly resolveUserId: () => Promise<string | null>,
  ) {
    this.table = assertValidTable(table);
  }

  select(columns = "*") {
    this.selectCols = columns;
    if (this.mode !== "select") {
      this.wantReturn = true;
    }
    return this;
  }

  insert(rows: Record<string, unknown> | Array<Record<string, unknown>>) {
    this.mode = "insert";
    this.payloadRows = Array.isArray(rows) ? rows : [rows];
    return this;
  }

  update(patch: Record<string, unknown>) {
    this.mode = "update";
    this.updatePatch = patch;
    return this;
  }

  upsert(
    rows: Record<string, unknown> | Array<Record<string, unknown>>,
    options?: { onConflict?: string },
  ) {
    this.mode = "upsert";
    this.payloadRows = Array.isArray(rows) ? rows : [rows];
    this.onConflictCols = (options?.onConflict ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .map(assertValidColumn);
    return this;
  }

  delete() {
    this.mode = "delete";
    return this;
  }

  eq(column: string, value: unknown) {
    const col = assertValidColumn(column);
    this.filters.push({ sql: `${col} = ?`, params: [serializeValue(col, value)] });
    return this;
  }

  neq(column: string, value: unknown) {
    const col = assertValidColumn(column);
    this.filters.push({ sql: `${col} <> ?`, params: [serializeValue(col, value)] });
    return this;
  }

  gt(column: string, value: unknown) {
    const col = assertValidColumn(column);
    this.filters.push({ sql: `${col} > ?`, params: [serializeValue(col, value)] });
    return this;
  }

  gte(column: string, value: unknown) {
    const col = assertValidColumn(column);
    this.filters.push({ sql: `${col} >= ?`, params: [serializeValue(col, value)] });
    return this;
  }

  lt(column: string, value: unknown) {
    const col = assertValidColumn(column);
    this.filters.push({ sql: `${col} < ?`, params: [serializeValue(col, value)] });
    return this;
  }

  lte(column: string, value: unknown) {
    const col = assertValidColumn(column);
    this.filters.push({ sql: `${col} <= ?`, params: [serializeValue(col, value)] });
    return this;
  }

  is(column: string, value: null | boolean) {
    const col = assertValidColumn(column);
    if (value === null) {
      this.filters.push({ sql: `${col} IS NULL`, params: [] });
    } else {
      this.filters.push({ sql: `${col} = ?`, params: [value ? 1 : 0] });
    }
    return this;
  }

  not(column: string, operator: string, value: unknown) {
    const col = assertValidColumn(column);
    if (operator === "is" && value === null) {
      this.filters.push({ sql: `${col} IS NOT NULL`, params: [] });
    } else if (operator === "eq") {
      this.filters.push({ sql: `${col} <> ?`, params: [serializeValue(col, value)] });
    } else {
      throw new Error(`Unsupported .not operator "${operator}"`);
    }
    return this;
  }

  in(column: string, values: readonly unknown[]) {
    const col = assertValidColumn(column);
    if (values.length === 0) {
      this.filters.push({ sql: "1 = 0", params: [] });
      return this;
    }
    const placeholders = values.map(() => "?").join(", ");
    this.filters.push({
      sql: `${col} IN (${placeholders})`,
      params: values.map((v) => serializeValue(col, v)),
    });
    return this;
  }

  ilike(column: string, pattern: string) {
    const col = assertValidColumn(column);
    this.filters.push({ sql: `lower(${col}) LIKE lower(?)`, params: [pattern] });
    return this;
  }

  order(column: string, options?: { ascending?: boolean }) {
    this.orders.push({
      column: assertValidColumn(column),
      ascending: options?.ascending !== false,
    });
    return this;
  }

  limit(n: number) {
    this.limitVal = Math.max(0, Math.floor(n));
    return this;
  }

  single() {
    this.singleMode = "single";
    return this.execute();
  }

  maybeSingle() {
    this.singleMode = "maybeSingle";
    return this.execute();
  }

  then<TResult1 = QueryResult, TResult2 = never>(
    onfulfilled?: ((value: QueryResult) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
  ): Promise<TResult1 | TResult2> {
    return this.execute().then(onfulfilled, onrejected);
  }

  private getTableColumns(): Set<string> {
    const info = this.db.prepare(`PRAGMA table_info(${this.table})`).all() as Array<{
      name: string;
    }>;
    return new Set(info.map((c) => c.name));
  }

  private parseSelectedColumns(): string {
    const trimmed = this.selectCols.trim();
    if (trimmed === "*") return "*";
    return trimmed
      .split(",")
      .map((part) => assertValidColumn(part.trim()))
      .join(", ");
  }

  private async execute(): Promise<QueryResult> {
    try {
      const activeUid = await this.resolveUserId();
      if (!activeUid) {
        return { data: null, error: { message: "Unauthorized" } };
      }

      const ownerCol = this.table === "profiles" ? "id" : "user_id";
      const tableCols = this.getTableColumns();
      const nowIso = new Date().toISOString();

      // Always enforce tenant isolation equivalent to PostgreSQL RLS
      const tenantFilter: FilterClause = { sql: `${ownerCol} = ?`, params: [activeUid] };
      const allFilters = [tenantFilter, ...this.filters];
      const whereSql = allFilters.map((f) => f.sql).join(" AND ");
      const whereParams = allFilters.flatMap((f) => f.params);

      if (this.mode === "select") {
        const colsSql = this.parseSelectedColumns();
        const orderSql =
          this.orders.length > 0
            ? ` ORDER BY ${this.orders.map((o) => `${o.column} ${o.ascending ? "ASC" : "DESC"}`).join(", ")}`
            : "";
        const limitSql = this.limitVal !== null ? ` LIMIT ${this.limitVal}` : "";
        const rows = this.db
          .prepare(`SELECT ${colsSql} FROM ${this.table} WHERE ${whereSql}${orderSql}${limitSql}`)
          .all(...whereParams) as Array<Record<string, unknown>>;

        const deserialized = rows.map((r) => deserializeRow(r)!);
        return this.formatResult(deserialized);
      }

      if (this.mode === "insert" || this.mode === "upsert") {
        const inserted: Array<Record<string, unknown>> = [];
        for (const row of this.payloadRows) {
          const prepared: Record<string, unknown> = { ...row };
          // Enforce tenant ownership on insert/upsert
          if (prepared[ownerCol] && prepared[ownerCol] !== activeUid) {
            return { data: null, error: { message: "Row level security violation" } };
          }
          prepared[ownerCol] = activeUid;
          if (tableCols.has("id") && !prepared.id) {
            prepared.id = crypto.randomUUID();
          }
          if (tableCols.has("created_at") && !prepared.created_at) {
            prepared.created_at = nowIso;
          }
          if (tableCols.has("updated_at") && !prepared.updated_at) {
            prepared.updated_at = nowIso;
          }

          const keys = Object.keys(prepared)
            .filter((k) => prepared[k] !== undefined)
            .map(assertValidColumn);
          const vals = keys.map((k) => serializeValue(k, prepared[k]));
          const placeholders = keys.map(() => "?").join(", ");

          let conflictClause = "";
          if (this.mode === "upsert" && this.onConflictCols.length > 0) {
            const updateCols = keys.filter(
              (k) => k !== "id" && k !== "created_at" && !this.onConflictCols.includes(k),
            );
            const setSql = updateCols.map((k) => `${k} = excluded.${k}`).join(", ");
            conflictClause = setSql
              ? ` ON CONFLICT (${this.onConflictCols.join(", ")}) DO UPDATE SET ${setSql}`
              : ` ON CONFLICT (${this.onConflictCols.join(", ")}) DO NOTHING`;
          }

          const returningSql = this.wantReturn ? ` RETURNING ${this.parseSelectedColumns()}` : "";
          const stmt = this.db.prepare(
            `INSERT INTO ${this.table} (${keys.join(", ")}) VALUES (${placeholders})${conflictClause}${returningSql}`,
          );

          if (this.wantReturn) {
            const out = stmt.get(...vals) as Record<string, unknown> | undefined;
            if (out) inserted.push(deserializeRow(out)!);
          } else {
            stmt.run(...vals);
          }
        }

        if (!this.wantReturn) return { data: null, error: null };
        return this.formatResult(inserted);
      }

      if (this.mode === "update") {
        const patch: Record<string, unknown> = { ...this.updatePatch };
        if (tableCols.has("updated_at") && !patch.updated_at) {
          patch.updated_at = nowIso;
        }
        const keys = Object.keys(patch)
          .filter((k) => patch[k] !== undefined && k !== ownerCol)
          .map(assertValidColumn);

        if (keys.length === 0) return { data: null, error: null };

        const setSql = keys.map((k) => `${k} = ?`).join(", ");
        const setParams = keys.map((k) => serializeValue(k, patch[k]));
        const returningSql = this.wantReturn ? ` RETURNING ${this.parseSelectedColumns()}` : "";
        const stmt = this.db.prepare(
          `UPDATE ${this.table} SET ${setSql} WHERE ${whereSql}${returningSql}`,
        );

        if (this.wantReturn) {
          const rows = stmt.all(...setParams, ...whereParams) as Array<Record<string, unknown>>;
          return this.formatResult(rows.map((r) => deserializeRow(r)!));
        }

        stmt.run(...setParams, ...whereParams);
        return { data: null, error: null };
      }

      if (this.mode === "delete") {
        const stmt = this.db.prepare(`DELETE FROM ${this.table} WHERE ${whereSql}`);
        stmt.run(...whereParams);
        return { data: null, error: null };
      }

      return { data: null, error: null };
    } catch (err) {
      return {
        data: null,
        error: { message: err instanceof Error ? err.message : "Local database error" },
      };
    }
  }

  private formatResult(rows: Array<Record<string, unknown>>): QueryResult {
    if (this.singleMode === "single") {
      if (rows.length !== 1) {
        return { data: null, error: { message: "Expected single row" } };
      }
      return { data: rows[0]!, error: null };
    }
    if (this.singleMode === "maybeSingle") {
      return { data: rows[0] ?? null, error: null };
    }
    return { data: rows, error: null };
  }
}

export function createLocalSupabaseAdapter(
  db: DatabaseSync,
  cookies: LocalCookieAdapter,
): SupabaseClient<Database> {
  let cachedUser: { id: string; email: string; user_metadata: { full_name: string } } | null | undefined;

  async function resolveCurrentUser() {
    if (cachedUser !== undefined) return cachedUser;
    const token = cookies.get(LOCAL_SESSION_COOKIE);
    const verified = await verifyLocalSessionToken(token);
    if (!verified) {
      cachedUser = null;
      return null;
    }

    const row = db
      .prepare("SELECT id, email, full_name FROM local_users WHERE id = ?")
      .get(verified.uid) as { id: string; email: string; full_name: string } | undefined;

    if (!row) {
      cachedUser = null;
      return null;
    }

    cachedUser = {
      id: row.id,
      email: row.email,
      user_metadata: { full_name: row.full_name },
    };
    return cachedUser;
  }

  async function resolveUserId(): Promise<string | null> {
    const user = await resolveCurrentUser();
    return user?.id ?? null;
  }

  async function issueSessionCookie(userId: string, email: string) {
    const maxAgeSec = 60 * 60 * 24 * 7; // 7 days
    const token = await signLocalSessionToken({
      uid: userId,
      email,
      exp: Date.now() + maxAgeSec * 1000,
    });
    cookies.set(LOCAL_SESSION_COOKIE, token, maxAgeSec);
  }

  const adapter = {
    auth: {
      async getUser() {
        const user = await resolveCurrentUser();
        return { data: { user }, error: null };
      },

      async signInWithPassword({ email, password }: { email: string; password: string }) {
        const userRow = db
          .prepare("SELECT id, email, password_hash, full_name FROM local_users WHERE email = ?")
          .get(email.trim()) as
          | { id: string; email: string; password_hash: string; full_name: string }
          | undefined;

        if (!userRow || !verifyPassword(password, userRow.password_hash)) {
          return { data: { user: null, session: null }, error: { message: "Invalid email or password." } };
        }

        await issueSessionCookie(userRow.id, userRow.email);
        cachedUser = {
          id: userRow.id,
          email: userRow.email,
          user_metadata: { full_name: userRow.full_name },
        };

        return {
          data: { user: cachedUser, session: { access_token: "local" } },
          error: null,
        };
      },

      async signUp({
        email,
        password,
        options,
      }: {
        email: string;
        password: string;
        options?: { data?: { full_name?: string } };
      }) {
        const normalizedEmail = email.trim().toLowerCase();
        const exists = db
          .prepare("SELECT id FROM local_users WHERE email = ?")
          .get(normalizedEmail);

        if (exists) {
          return {
            data: { user: null, session: null },
            error: { message: "An account with this email already exists." },
          };
        }

        const userId = crypto.randomUUID();
        const fullName = options?.data?.full_name?.trim() || "";
        const nowIso = new Date().toISOString();

        db.exec("BEGIN IMMEDIATE");
        try {
          db.prepare(
            `INSERT INTO local_users (id, email, password_hash, full_name, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?)`,
          ).run(userId, normalizedEmail, hashPassword(password), fullName, nowIso, nowIso);

          provisionNewLocalUser(db, userId, fullName, {
            isDemo: false,
            onboardingCompleted: false,
          });
          db.exec("COMMIT");
        } catch (err) {
          db.exec("ROLLBACK");
          return {
            data: { user: null, session: null },
            error: { message: err instanceof Error ? err.message : "Could not create user." },
          };
        }

        await issueSessionCookie(userId, normalizedEmail);
        cachedUser = {
          id: userId,
          email: normalizedEmail,
          user_metadata: { full_name: fullName },
        };

        return {
          data: { user: cachedUser, session: { access_token: "local" } },
          error: null,
        };
      },

      async signOut() {
        cookies.delete(LOCAL_SESSION_COOKIE);
        cachedUser = null;
        return { error: null };
      },

      async updateUser({ password }: { password?: string }) {
        const user = await resolveCurrentUser();
        if (!user) return { data: { user: null }, error: { message: "Unauthorized" } };
        if (password) {
          db.prepare("UPDATE local_users SET password_hash = ?, updated_at = ? WHERE id = ?").run(
            hashPassword(password),
            new Date().toISOString(),
            user.id,
          );
        }
        return { data: { user }, error: null };
      },

      async resetPasswordForEmail() {
        // Local SQLite mode has no outbound email server; return clean no-op
        return { data: {}, error: null };
      },

      async exchangeCodeForSession() {
        return { data: { session: null }, error: { message: "Not used in local database mode." } };
      },
    },

    from(table: string) {
      return new LocalQueryBuilder(db, table, resolveUserId);
    },

    async rpc(fnName: string, args: Record<string, unknown> = {}) {
      const userId = await resolveUserId();
      if (!userId) return { data: null, error: { message: "Unauthorized" } };

      const nowIso = new Date().toISOString();

      try {
        if (fnName === "record_transaction") {
          const accountId = String(args.p_account_id ?? "");
          const type = String(args.p_type ?? "");
          const amountCents = parseMoneyToCents(String(args.p_amount ?? "0"));
          if (amountCents <= 0) throw new Error("Transaction amount must be greater than zero");
          if (type !== "income" && type !== "expense") {
            throw new Error("record_transaction supports only income or expense");
          }
          const amountStr = centsToDecimalString(amountCents);
          const occurredOn = String(args.p_occurred_on ?? nowIso.slice(0, 10));
          const categoryId = (args.p_category_id as string | null) ?? null;
          const merchant = String(args.p_merchant ?? "");
          const notes = String(args.p_notes ?? "");
          const savingsGoalId = (args.p_savings_goal_id as string | null) ?? null;
          const debtId = (args.p_debt_id as string | null) ?? null;
          const recurringId = (args.p_recurring_id as string | null) ?? null;
          const idempotencyKey = (args.p_idempotency_key as string | null) ?? null;

          db.exec("BEGIN IMMEDIATE");
          try {
            if (idempotencyKey) {
              const existing = db
                .prepare("SELECT * FROM transactions WHERE user_id = ? AND idempotency_key = ?")
                .get(userId, idempotencyKey) as Record<string, unknown> | undefined;
              if (existing) {
                db.exec("COMMIT");
                return { data: deserializeRow(existing), error: null };
              }
            }

            const acc = db
              .prepare("SELECT id, current_balance FROM finance_accounts WHERE id = ? AND user_id = ?")
              .get(accountId, userId) as { id: string; current_balance: string } | undefined;
            if (!acc) throw new Error("Account not found or access denied");

            const txId = crypto.randomUUID();
            db.prepare(
              `INSERT INTO transactions (id, user_id, account_id, category_id, recurring_id, savings_goal_id, debt_id, type, amount, occurred_on, merchant, notes, idempotency_key, created_at, updated_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            ).run(
              txId,
              userId,
              accountId,
              categoryId,
              recurringId,
              savingsGoalId,
              debtId,
              type,
              amountStr,
              occurredOn,
              merchant,
              notes,
              idempotencyKey,
              nowIso,
              nowIso,
            );

            const curBalCents = parseSignedMoneyToCents(acc.current_balance);
            const nextBalCents =
              type === "income"
                ? addCents(curBalCents, amountCents)
                : subtractCents(curBalCents, amountCents);
            db.prepare(
              "UPDATE finance_accounts SET current_balance = ?, updated_at = ? WHERE id = ? AND user_id = ?",
            ).run(centsToDecimalString(nextBalCents), nowIso, accountId, userId);

            if (savingsGoalId) {
              const sg = db
                .prepare("SELECT current_amount, target_amount, status FROM savings_goals WHERE id = ? AND user_id = ?")
                .get(savingsGoalId, userId) as
                | { current_amount: string; target_amount: string; status: string }
                | undefined;
              if (sg) {
                const nextSav = addCents(parseMoneyToCents(sg.current_amount), amountCents);
                const nextStatus =
                  nextSav >= parseMoneyToCents(sg.target_amount) ? "completed" : sg.status;
                db.prepare(
                  "UPDATE savings_goals SET current_amount = ?, status = ?, updated_at = ? WHERE id = ? AND user_id = ?",
                ).run(centsToDecimalString(nextSav), nextStatus, nowIso, savingsGoalId, userId);
              }
            }

            if (debtId) {
              const debt = db
                .prepare("SELECT remaining_amount FROM debts WHERE id = ? AND user_id = ?")
                .get(debtId, userId) as { remaining_amount: string } | undefined;
              if (debt) {
                const nextRem = Math.max(
                  0,
                  subtractCents(parseMoneyToCents(debt.remaining_amount), amountCents),
                );
                db.prepare(
                  "UPDATE debts SET remaining_amount = ?, status = ?, updated_at = ? WHERE id = ? AND user_id = ?",
                ).run(
                  centsToDecimalString(nextRem),
                  nextRem === 0 ? "paid_off" : "active",
                  nowIso,
                  debtId,
                  userId,
                );
              }
            }

            // Monthly budget threshold notification check
            if (type === "expense" && categoryId) {
              const monthPrefix = occurredOn.slice(0, 7);
              const monthDate = `${monthPrefix}-01`;
              const budget = db
                .prepare(
                  `SELECT b.limit_amount, b.alert_threshold_pct, c.name AS category_name
                   FROM budgets b JOIN finance_categories c ON c.id = b.category_id
                   WHERE b.user_id = ? AND b.category_id = ? AND b.month_date = ?`,
                )
                .get(userId, categoryId, monthDate) as
                | { limit_amount: string; alert_threshold_pct: number; category_name: string }
                | undefined;

              if (budget) {
                const monthExpenses = db
                  .prepare(
                    `SELECT amount FROM transactions
                     WHERE user_id = ? AND category_id = ? AND type = 'expense' AND occurred_on LIKE ?`,
                  )
                  .all(userId, categoryId, `${monthPrefix}-%`) as Array<{ amount: string }>;

                const spentCents = monthExpenses.reduce(
                  (accSum, row) => addCents(accSum, parseMoneyToCents(row.amount)),
                  0,
                );
                const limitCents = parseMoneyToCents(budget.limit_amount);
                const pct = percentageOf(spentCents, limitCents);

                if (pct >= 100) {
                  db.prepare(
                    `INSERT OR IGNORE INTO notifications (id, user_id, category, title, body, action_url, dedupe_key, created_at)
                     VALUES (?, ?, 'budget_alert', ?, ?, '/finance', ?, ?)`,
                  ).run(
                    crypto.randomUUID(),
                    userId,
                    `${budget.category_name} budget exceeded`,
                    `Monthly spending reached ${pct}% of your limit.`,
                    `budget:${categoryId}:${monthPrefix}:100`,
                    nowIso,
                  );
                } else if (pct >= budget.alert_threshold_pct) {
                  db.prepare(
                    `INSERT OR IGNORE INTO notifications (id, user_id, category, title, body, action_url, dedupe_key, created_at)
                     VALUES (?, ?, 'budget_alert', ?, ?, '/finance', ?, ?)`,
                  ).run(
                    crypto.randomUUID(),
                    userId,
                    `${budget.category_name} budget nearing limit`,
                    `Monthly spending reached ${pct}% of your budget.`,
                    `budget:${categoryId}:${monthPrefix}:warn`,
                    nowIso,
                  );
                }
              }
            }

            const inserted = db
              .prepare("SELECT * FROM transactions WHERE id = ?")
              .get(txId) as Record<string, unknown>;
            db.exec("COMMIT");
            return { data: deserializeRow(inserted), error: null };
          } catch (err) {
            db.exec("ROLLBACK");
            throw err;
          }
        }

        if (fnName === "create_account_transfer") {
          const fromId = String(args.p_from_account_id ?? "");
          const toId = String(args.p_to_account_id ?? "");
          if (fromId === toId) throw new Error("Source and destination accounts must differ");
          const amountCents = parseMoneyToCents(String(args.p_amount ?? "0"));
          if (amountCents <= 0) throw new Error("Transfer amount must be greater than zero");
          const amountStr = centsToDecimalString(amountCents);
          const occurredOn = String(args.p_occurred_on ?? nowIso.slice(0, 10));
          const notes = String(args.p_notes ?? "");
          const idemKey = (args.p_idempotency_key as string | null) ?? null;
          const outKey = idemKey ? `${idemKey}:out` : null;
          const inKey = idemKey ? `${idemKey}:in` : null;

          db.exec("BEGIN IMMEDIATE");
          try {
            if (outKey) {
              const existing = db
                .prepare("SELECT id, transfer_pair_id FROM transactions WHERE user_id = ? AND idempotency_key = ?")
                .get(userId, outKey) as { id: string; transfer_pair_id: string } | undefined;
              if (existing) {
                db.exec("COMMIT");
                return {
                  data: [{ out_transaction_id: existing.id, in_transaction_id: existing.transfer_pair_id }],
                  error: null,
                };
              }
            }

            const fromAcc = db
              .prepare("SELECT id, current_balance FROM finance_accounts WHERE id = ? AND user_id = ?")
              .get(fromId, userId) as { id: string; current_balance: string } | undefined;
            const toAcc = db
              .prepare("SELECT id, current_balance FROM finance_accounts WHERE id = ? AND user_id = ?")
              .get(toId, userId) as { id: string; current_balance: string } | undefined;

            if (!fromAcc || !toAcc) throw new Error("Account not found or access denied");

            const outId = crypto.randomUUID();
            const inId = crypto.randomUUID();

            db.prepare(
              `INSERT INTO transactions (id, user_id, account_id, type, transfer_direction, amount, occurred_on, merchant, notes, idempotency_key, created_at, updated_at)
               VALUES (?, ?, ?, 'transfer', 'out', ?, ?, 'Wallet Transfer', ?, ?, ?, ?)`,
            ).run(outId, userId, fromId, amountStr, occurredOn, notes, outKey, nowIso, nowIso);

            db.prepare(
              `INSERT INTO transactions (id, user_id, account_id, type, transfer_direction, transfer_pair_id, amount, occurred_on, merchant, notes, idempotency_key, created_at, updated_at)
               VALUES (?, ?, ?, 'transfer', 'in', ?, ?, ?, 'Wallet Transfer', ?, ?, ?, ?)`,
            ).run(inId, userId, toId, outId, amountStr, occurredOn, notes, inKey, nowIso, nowIso);

            db.prepare("UPDATE transactions SET transfer_pair_id = ? WHERE id = ?").run(inId, outId);

            db.prepare(
              "UPDATE finance_accounts SET current_balance = ?, updated_at = ? WHERE id = ? AND user_id = ?",
            ).run(
              centsToDecimalString(subtractCents(parseSignedMoneyToCents(fromAcc.current_balance), amountCents)),
              nowIso,
              fromId,
              userId,
            );

            db.prepare(
              "UPDATE finance_accounts SET current_balance = ?, updated_at = ? WHERE id = ? AND user_id = ?",
            ).run(
              centsToDecimalString(addCents(parseSignedMoneyToCents(toAcc.current_balance), amountCents)),
              nowIso,
              toId,
              userId,
            );

            db.exec("COMMIT");
            return { data: [{ out_transaction_id: outId, in_transaction_id: inId }], error: null };
          } catch (err) {
            db.exec("ROLLBACK");
            throw err;
          }
        }

        if (fnName === "delete_transaction_atomic") {
          const txId = String(args.p_transaction_id ?? "");
          db.exec("BEGIN IMMEDIATE");
          try {
            const tx = db
              .prepare("SELECT * FROM transactions WHERE id = ? AND user_id = ?")
              .get(txId, userId) as
              | {
                  id: string;
                  account_id: string;
                  type: string;
                  transfer_direction: string | null;
                  transfer_pair_id: string | null;
                  amount: string;
                  savings_goal_id: string | null;
                  debt_id: string | null;
                }
              | undefined;
            if (!tx) throw new Error("Transaction not found");

            const amountCents = parseMoneyToCents(tx.amount);

            if (tx.type === "transfer") {
              const adjust = (accId: string, dir: string | null) => {
                const a = db
                  .prepare("SELECT current_balance FROM finance_accounts WHERE id = ? AND user_id = ?")
                  .get(accId, userId) as { current_balance: string } | undefined;
                if (!a) return;
                const bal = parseSignedMoneyToCents(a.current_balance);
                const next = dir === "out" ? addCents(bal, amountCents) : subtractCents(bal, amountCents);
                db.prepare("UPDATE finance_accounts SET current_balance = ?, updated_at = ? WHERE id = ?").run(
                  centsToDecimalString(next),
                  nowIso,
                  accId,
                );
              };

              adjust(tx.account_id, tx.transfer_direction);

              if (tx.transfer_pair_id) {
                const pair = db
                  .prepare("SELECT id, account_id, transfer_direction FROM transactions WHERE id = ? AND user_id = ?")
                  .get(tx.transfer_pair_id, userId) as
                  | { id: string; account_id: string; transfer_direction: string | null }
                  | undefined;
                if (pair) {
                  adjust(pair.account_id, pair.transfer_direction);
                  db.prepare("UPDATE transactions SET transfer_pair_id = NULL WHERE id IN (?, ?)").run(tx.id, pair.id);
                  db.prepare("DELETE FROM transactions WHERE id IN (?, ?) AND user_id = ?").run(tx.id, pair.id, userId);
                } else {
                  db.prepare("DELETE FROM transactions WHERE id = ? AND user_id = ?").run(tx.id, userId);
                }
              } else {
                db.prepare("DELETE FROM transactions WHERE id = ? AND user_id = ?").run(tx.id, userId);
              }
            } else {
              const a = db
                .prepare("SELECT current_balance FROM finance_accounts WHERE id = ? AND user_id = ?")
                .get(tx.account_id, userId) as { current_balance: string } | undefined;
              if (a) {
                const bal = parseSignedMoneyToCents(a.current_balance);
                const next =
                  tx.type === "income"
                    ? subtractCents(bal, amountCents)
                    : addCents(bal, amountCents);
                db.prepare("UPDATE finance_accounts SET current_balance = ?, updated_at = ? WHERE id = ?").run(
                  centsToDecimalString(next),
                  nowIso,
                  tx.account_id,
                );
              }

              if (tx.savings_goal_id) {
                const sg = db
                  .prepare("SELECT current_amount FROM savings_goals WHERE id = ? AND user_id = ?")
                  .get(tx.savings_goal_id, userId) as { current_amount: string } | undefined;
                if (sg) {
                  const next = Math.max(0, subtractCents(parseMoneyToCents(sg.current_amount), amountCents));
                  db.prepare("UPDATE savings_goals SET current_amount = ?, updated_at = ? WHERE id = ?").run(
                    centsToDecimalString(next),
                    nowIso,
                    tx.savings_goal_id,
                  );
                }
              }

              if (tx.debt_id) {
                const d = db
                  .prepare("SELECT remaining_amount FROM debts WHERE id = ? AND user_id = ?")
                  .get(tx.debt_id, userId) as { remaining_amount: string } | undefined;
                if (d) {
                  const next = addCents(parseMoneyToCents(d.remaining_amount), amountCents);
                  db.prepare("UPDATE debts SET remaining_amount = ?, status = 'active', updated_at = ? WHERE id = ?").run(
                    centsToDecimalString(next),
                    nowIso,
                    tx.debt_id,
                  );
                }
              }

              db.prepare("DELETE FROM transactions WHERE id = ? AND user_id = ?").run(tx.id, userId);
            }

            db.exec("COMMIT");
            return { data: null, error: null };
          } catch (err) {
            db.exec("ROLLBACK");
            throw err;
          }
        }

        if (fnName === "reconcile_account_balance") {
          const accountId = String(args.p_account_id ?? "");
          const acc = db
            .prepare("SELECT id, initial_balance, current_balance FROM finance_accounts WHERE id = ? AND user_id = ?")
            .get(accountId, userId) as
            | { id: string; initial_balance: string; current_balance: string }
            | undefined;
          if (!acc) throw new Error("Account not found");

          const txs = db
            .prepare("SELECT type, transfer_direction, amount FROM transactions WHERE account_id = ? AND user_id = ?")
            .all(accountId, userId) as Array<{
            type: string;
            transfer_direction: string | null;
            amount: string;
          }>;

          let computed = parseSignedMoneyToCents(acc.initial_balance);
          for (const tx of txs) {
            const amt = parseMoneyToCents(tx.amount);
            if (tx.type === "income" || (tx.type === "transfer" && tx.transfer_direction === "in")) {
              computed = addCents(computed, amt);
            } else {
              computed = subtractCents(computed, amt);
            }
          }

          const storedStr = centsToDecimalString(parseSignedMoneyToCents(acc.current_balance));
          const computedStr = centsToDecimalString(computed);
          return {
            data: [
              {
                account_id: acc.id,
                stored_balance: storedStr,
                computed_balance: computedStr,
                is_reconciled: storedStr === computedStr,
              },
            ],
            error: null,
          };
        }

        return { data: null, error: { message: `Unknown RPC "${fnName}"` } };
      } catch (err) {
        return {
          data: null,
          error: { message: err instanceof Error ? err.message : "RPC execution failed" },
        };
      }
    },
  };

  return adapter as unknown as SupabaseClient<Database>;
}
