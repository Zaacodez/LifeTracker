import type { Metadata } from "next";
import { isDatabaseReady } from "@/lib/env";
import { ForgotPasswordForm } from "@/modules/auth/components/auth-forms";

export const metadata: Metadata = {
  title: "Forgot Password",
};

export default function ForgotPasswordPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-semibold tracking-tight text-ink">Reset your password</h1>
        <p className="mt-1 text-xs text-ink-secondary">
          Enter your account email and we will send a password recovery link.
        </p>
      </div>
      <ForgotPasswordForm supabaseReady={isDatabaseReady()} />
    </div>
  );
}
