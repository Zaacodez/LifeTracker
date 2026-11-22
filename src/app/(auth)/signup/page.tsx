import type { Metadata } from "next";
import { Badge } from "@/components/ui/badge";
import { getDbProvider, isDatabaseReady } from "@/lib/env";
import { SignupForm } from "@/modules/auth/components/auth-forms";

export const metadata: Metadata = {
  title: "Create Account",
};

export default function SignupPage() {
  const dbProvider = getDbProvider();
  return (
    <div className="space-y-4">
      <div>
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-lg font-semibold tracking-tight text-ink">Create your account</h1>
          <Badge variant={dbProvider === "local" ? "brand" : "positive"} className="text-[10px]">
            {dbProvider === "local" ? "Local SQLite" : "Supabase"}
          </Badge>
        </div>
        <p className="mt-1 text-xs text-ink-secondary">
          Start organizing your productivity, finances, and goals in one calm workspace.
        </p>
      </div>
      <SignupForm supabaseReady={isDatabaseReady()} />
    </div>
  );
}
