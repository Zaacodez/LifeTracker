import type { Metadata } from "next";
import { Badge } from "@/components/ui/badge";
import { getDbProvider, isDatabaseReady, isDemoConfigured } from "@/lib/env";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { getServerLanguage } from "@/lib/i18n/server";
import { LoginForm } from "@/modules/auth/components/auth-forms";

export const metadata: Metadata = {
  title: "Sign In",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ setup?: string }>;
}) {
  const [params, lang] = await Promise.all([searchParams, getServerLanguage()]);
  const t = getDictionary(lang);
  const dbProvider = getDbProvider();
  const dbReady = isDatabaseReady();
  const demoReady = isDemoConfigured();

  return (
    <div className="space-y-4">
      <div>
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-lg font-semibold tracking-tight text-ink">{t.auth.signInTitle}</h1>
          <Badge variant={dbProvider === "local" ? "brand" : "positive"} className="text-[10px]">
            {dbProvider === "local" ? "Local SQLite" : "Supabase"}
          </Badge>
        </div>
        <p className="mt-1 text-xs text-ink-secondary">{t.auth.signInSubtitle}</p>
      </div>
      <LoginForm
        supabaseReady={dbReady}
        demoReady={demoReady}
        setupBanner={params.setup === "missing-env" && !dbReady}
      />
    </div>
  );
}
