import type { Metadata } from "next";
import { ResetPasswordForm } from "@/modules/auth/components/auth-forms";

export const metadata: Metadata = {
  title: "Update Password",
};

export default function ResetPasswordPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-semibold tracking-tight text-ink">Set a new password</h1>
        <p className="mt-1 text-xs text-ink-secondary">
          Choose a strong password of at least 8 characters.
        </p>
      </div>
      <ResetPasswordForm />
    </div>
  );
}
