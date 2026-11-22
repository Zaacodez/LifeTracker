import type { Metadata } from "next";
import { Badge } from "@/components/ui/badge";
import { getDbProvider, isDatabaseReady, isDemoConfigured } from "@/lib/env";
import { LoginForm } from "@/modules/auth/components/auth-forms";

export const metadata: Metadata = {
  title: "Sign In",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ setup?: string }>;
}) {
  const params = await searchParams;
  const dbProvider = getDbProvider();
  const dbReady = isDatabaseReady();
  const demoReady = isDemoConfigured();

  return (
    <div className="space-y-4">
      <div>
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-lg font-semibold tracking-tight text-ink">Sign in to LifeTracker</h1>
          <Badge variant={dbProvider === "local" ? "brand" : "positive"} className="text-[10px]">
            {dbProvider === "local" ? "Local SQLite" : "Supabase"}
          </Badge>
        </div>
        <p className="mt-1 text-xs text-ink-secondary">
          Access your unified workspace for tasks, finances, habits, and goals.
        </p>
      </div>
      <LoginForm
        supabaseReady={dbReady}
        demoReady={demoReady}
        setupBanner={params.setup === "missing-env" && !dbReady}
      />
    </div>
  );
}
