import { z } from "zod";

const publicEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.string().url().optional(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1).optional(),
  NEXT_PUBLIC_APP_URL: z.string().url().default("http://localhost:3000"),
});

const serverEnvSchema = z.object({
  DB_PROVIDER: z.enum(["auto", "local", "supabase"]).default("auto"),
  LOCAL_DB_PATH: z.string().optional(),
  LOCAL_SESSION_SECRET: z.string().optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional(),
  DEMO_USER_EMAIL: z.string().email().optional(),
  DEMO_USER_PASSWORD: z.string().optional(),
  GEMINI_API_KEY: z.string().optional(),
  GEMINI_MODEL: z.string().default("gemini-2.5-flash"),
});

export type PublicEnv = z.infer<typeof publicEnvSchema>;
export type ServerEnv = z.infer<typeof serverEnvSchema>;
export type ResolvedDbProvider = "local" | "supabase";

export function getPublicEnv(): PublicEnv {
  const parsed = publicEnvSchema.safeParse({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL || undefined,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || undefined,
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
  });

  if (!parsed.success) {
    return {
      NEXT_PUBLIC_APP_URL: "http://localhost:3000",
    };
  }

  return parsed.data;
}

export function getServerEnv(): ServerEnv {
  const parsed = serverEnvSchema.safeParse({
    DB_PROVIDER: process.env.DB_PROVIDER || "auto",
    LOCAL_DB_PATH: process.env.LOCAL_DB_PATH || undefined,
    LOCAL_SESSION_SECRET: process.env.LOCAL_SESSION_SECRET || undefined,
    SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY || undefined,
    DEMO_USER_EMAIL: process.env.DEMO_USER_EMAIL || undefined,
    DEMO_USER_PASSWORD: process.env.DEMO_USER_PASSWORD || undefined,
    GEMINI_API_KEY: process.env.GEMINI_API_KEY || undefined,
    GEMINI_MODEL: process.env.GEMINI_MODEL || "gemini-2.5-flash",
  });

  if (!parsed.success) {
    return {
      DB_PROVIDER: "auto",
      GEMINI_MODEL: "gemini-2.5-flash",
    };
  }

  return parsed.data;
}

export function isSupabaseConfigured(): boolean {
  const env = getPublicEnv();
  return Boolean(
    env.NEXT_PUBLIC_SUPABASE_URL &&
      env.NEXT_PUBLIC_SUPABASE_ANON_KEY &&
      env.NEXT_PUBLIC_SUPABASE_ANON_KEY !== "your-supabase-anon-key",
  );
}

/**
 * Resolves active database engine:
 * - DB_PROVIDER=local -> always use built-in local SQLite (.data/lifetracker.db)
 * - DB_PROVIDER=supabase -> always use Supabase PostgreSQL
 * - DB_PROVIDER=auto (default) -> use Supabase when configured, otherwise local SQLite
 */
export function getDbProvider(): ResolvedDbProvider {
  const mode = getServerEnv().DB_PROVIDER;
  if (mode === "local") return "local";
  if (mode === "supabase") return "supabase";
  return isSupabaseConfigured() ? "supabase" : "local";
}

export function isDatabaseReady(): boolean {
  return getDbProvider() === "local" || isSupabaseConfigured();
}

export function isDemoConfigured(): boolean {
  if (getDbProvider() === "local") return true;
  const env = getServerEnv();
  return Boolean(isSupabaseConfigured() && env.DEMO_USER_EMAIL && env.DEMO_USER_PASSWORD);
}
