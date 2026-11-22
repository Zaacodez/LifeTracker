import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getDbProvider, getPublicEnv, isSupabaseConfigured } from "@/lib/env";
import { LOCAL_SESSION_COOKIE, verifyLocalSessionToken } from "@/lib/local-db/session";
import type { Database } from "@/lib/supabase/database.types";

const PROTECTED_PREFIXES = [
  "/dashboard",
  "/tasks",
  "/calendar",
  "/finance",
  "/habits",
  "/goals",
  "/assistant",
  "/reports",
  "/settings",
  "/onboarding",
];

const AUTH_ROUTES = ["/login", "/signup", "/forgot-password"];

function isProtectedPath(pathname: string): boolean {
  return PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

function isAuthRoute(pathname: string): boolean {
  return AUTH_ROUTES.some((route) => pathname === route || pathname.startsWith(`${route}/`));
}

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({
    request,
  });

  const { pathname } = request.nextUrl;

  if (getDbProvider() === "local") {
    const token = request.cookies.get(LOCAL_SESSION_COOKIE)?.value;
    const session = await verifyLocalSessionToken(token);

    if (!session && isProtectedPath(pathname)) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = "/login";
      loginUrl.searchParams.set("next", pathname);
      return NextResponse.redirect(loginUrl);
    }

    if (session && isAuthRoute(pathname)) {
      const destUrl = request.nextUrl.clone();
      destUrl.pathname = "/dashboard";
      destUrl.search = "";
      return NextResponse.redirect(destUrl);
    }

    return response;
  }

  if (!isSupabaseConfigured()) {
    if (isProtectedPath(pathname)) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = "/login";
      loginUrl.searchParams.set("setup", "missing-env");
      return NextResponse.redirect(loginUrl);
    }
    return response;
  }

  const { NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY } = getPublicEnv();

  const supabase = createServerClient<Database>(
    NEXT_PUBLIC_SUPABASE_URL!,
    NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user && isProtectedPath(pathname)) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (user && isAuthRoute(pathname)) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("onboarding_completed")
      .eq("id", user.id)
      .maybeSingle();

    const destUrl = request.nextUrl.clone();
    destUrl.pathname = profile && !profile.onboarding_completed ? "/onboarding" : "/dashboard";
    destUrl.search = "";
    return NextResponse.redirect(destUrl);
  }

  return response;
}
