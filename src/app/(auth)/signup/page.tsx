import type { Metadata } from "next";
import { Badge } from "@/components/ui/badge";
import { getDbProvider, isDatabaseReady } from "@/lib/env";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { getServerLanguage } from "@/lib/i18n/server";
import { SignupForm } from "@/modules/auth/components/auth-forms";

export const metadata: Metadata = {
  title: "Create Account",
};

export default async function SignupPage() {
  const lang = await getServerLanguage();
  const t = getDictionary(lang);
  const dbProvider = getDbProvider();
  return (
    <div className="space-y-4">
      <div>
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-lg font-semibold tracking-tight text-ink">
            {t.auth.createAccountTitle}
          </h1>
          <Badge variant={dbProvider === "local" ? "brand" : "positive"} className="text-[10px]">
            {dbProvider === "local" ? "Local SQLite" : "Supabase"}
          </Badge>
        </div>
        <p className="mt-1 text-xs text-ink-secondary">{t.auth.createAccountSubtitle}</p>
      </div>
      <SignupForm supabaseReady={isDatabaseReady()} />
    </div>
  );
}
