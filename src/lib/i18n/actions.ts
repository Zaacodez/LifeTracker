"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { z } from "zod";
import { getPublicEnv } from "@/lib/env";
import { fail, mapZodError, ok, type ActionResult } from "@/lib/errors";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  LANGUAGE_COOKIE_MAX_AGE,
  LANGUAGE_COOKIE_NAME,
  languageToDefaultLocale,
  type AppLanguage,
} from "./config";

const languageSchema = z.object({
  lang: z.enum(["en", "id"]),
});

function isHttpsProduction(): boolean {
  const { NEXT_PUBLIC_APP_URL } = getPublicEnv();
  return process.env.NODE_ENV === "production" && NEXT_PUBLIC_APP_URL.startsWith("https://");
}

export async function setLanguagePreference(
  lang: AppLanguage,
): Promise<ActionResult<{ lang: AppLanguage; locale?: string }>> {
  const parsed = languageSchema.safeParse({ lang });
  if (!parsed.success) {
    return mapZodError(parsed.error, "Unsupported language selection");
  }

  const nextLang = parsed.data.lang;
  const cookieStore = await cookies();
  cookieStore.set(LANGUAGE_COOKIE_NAME, nextLang, {
    path: "/",
    maxAge: LANGUAGE_COOKIE_MAX_AGE,
    sameSite: "lax",
    httpOnly: false,
    secure: isHttpsProduction(),
  });

  // Also persist to the authenticated user's profile so the choice follows them across devices/sessions.
  const supabase = await createServerSupabaseClient();
  let updatedLocale: string | undefined;

  if (supabase) {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) {
      const { data: profile } = await supabase
        .from("profiles")
        .select("locale")
        .eq("id", user.id)
        .maybeSingle();

      updatedLocale = languageToDefaultLocale(nextLang, profile?.locale);
      const { error } = await supabase
        .from("profiles")
        .update({ locale: updatedLocale })
        .eq("id", user.id);

      if (error) {
        return fail("INTERNAL_ERROR", "Could not save language preference to profile.");
      }
    }
  }

  revalidatePath("/", "layout");
  return ok({ lang: nextLang, locale: updatedLocale });
}
