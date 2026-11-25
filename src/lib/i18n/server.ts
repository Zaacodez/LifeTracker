import "server-only";
import { cookies } from "next/headers";
import { LANGUAGE_COOKIE_NAME, resolveAppLanguage, type AppLanguage } from "./config";

export async function getServerLanguage(profileLocale?: string | null): Promise<AppLanguage> {
  const cookieStore = await cookies();
  const cookieVal = cookieStore.get(LANGUAGE_COOKIE_NAME)?.value;
  return resolveAppLanguage(cookieVal, profileLocale);
}
