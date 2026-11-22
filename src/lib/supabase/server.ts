import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createServerClient } from "@supabase/ssr";
import { getDbProvider, getPublicEnv, isSupabaseConfigured } from "@/lib/env";
import { createLocalSupabaseAdapter } from "@/lib/local-db/client";
import { getLocalDatabase } from "@/lib/local-db/sqlite";
import type { Database } from "@/lib/supabase/database.types";

export async function createServerSupabaseClient() {
  const cookieStore = await cookies();

  if (getDbProvider() === "local") {
    const db = getLocalDatabase();
    return createLocalSupabaseAdapter(db, {
      get: (name) => cookieStore.get(name)?.value,
      set: (name, value, maxAgeSeconds) => {
        try {
          cookieStore.set(name, value, {
            httpOnly: true,
            sameSite: "lax",
            secure:
              process.env.NODE_ENV === "production" &&
              (process.env.NEXT_PUBLIC_APP_URL ?? "").startsWith("https://"),
            path: "/",
            maxAge: maxAgeSeconds,
          });
        } catch {
          // Cookie writes inside Server Components are ignored cleanly.
        }
      },
      delete: (name) => {
        try {
          cookieStore.delete(name);
        } catch {
          // Ignore inside RSC render.
        }
      },
    });
  }

  const { NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY } = getPublicEnv();
  if (!isSupabaseConfigured() || !NEXT_PUBLIC_SUPABASE_URL || !NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return null;
  }

  return createServerClient<Database>(
    NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => {
              cookieStore.set(name, value, options);
            });
          } catch {
            // Cookie writes inside Server Components are handled by middleware refresh.
          }
        },
      },
    },
  );
}

/**
 * Resolves the verified authenticated user for either Local SQLite or Supabase Auth.
 * Redirects to /login when unauthenticated.
 */
export async function requireUser() {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    redirect("/login?setup=missing-env");
  }

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    redirect("/login");
  }

  return { supabase, user };
}
