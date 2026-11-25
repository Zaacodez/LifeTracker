import type { Metadata } from "next";
import { isDatabaseReady } from "@/lib/env";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { getServerLanguage } from "@/lib/i18n/server";
import { ForgotPasswordForm } from "@/modules/auth/components/auth-forms";

export const metadata: Metadata = {
  title: "Forgot Password",
};

export default async function ForgotPasswordPage() {
  const lang = await getServerLanguage();
  const t = getDictionary(lang);
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-semibold tracking-tight text-ink">{t.auth.resetTitle}</h1>
        <p className="mt-1 text-xs text-ink-secondary">{t.auth.resetSubtitle}</p>
      </div>
      <ForgotPasswordForm supabaseReady={isDatabaseReady()} />
    </div>
  );
}
