"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { useLanguage } from "@/components/i18n/language-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  requestPasswordReset,
  signInWithPassword,
  signUpWithPassword,
  updatePassword,
} from "@/modules/auth/actions";
import { DemoLoginButton } from "./demo-login-button";

type FieldErrors = Record<string, string[]>;

function FieldError({ errors, name }: { errors?: FieldErrors; name: string }) {
  const msg = errors?.[name]?.[0];
  if (!msg) return null;
  return <p className="mt-1 text-xs text-danger">{msg}</p>;
}

export function LoginForm({
  supabaseReady,
  demoReady,
  setupBanner,
}: {
  supabaseReady: boolean;
  demoReady: boolean;
  setupBanner?: boolean;
}) {
  const router = useRouter();
  const { t } = useLanguage();
  const [isPending, startTransition] = React.useTransition();
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [formError, setFormError] = React.useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = React.useState<FieldErrors>();

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);
    setFieldErrors(undefined);

    startTransition(async () => {
      const res = await signInWithPassword({ email, password });
      if (!res.ok) {
        setFormError(res.error.message);
        setFieldErrors(res.error.fieldErrors);
        return;
      }
      router.push(res.data.redirectTo);
      router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      {(setupBanner || !supabaseReady) && (
        <div className="flex items-start gap-2.5 rounded-md border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
          <AlertCircle className="h-4 w-4 shrink-0 text-warning mt-0.5" />
          <div>
            <p className="font-semibold">{t.auth.setupBannerTitle}</p>
            <p className="mt-0.5 opacity-90">
              {t.auth.setupBannerBodyPrefix} <code className="font-mono">.env.example</code>{" "}
              {t.auth.setupBannerBodyMiddle} <code className="font-mono">.env.local</code>{" "}
              {t.auth.setupBannerBodySuffix}
            </p>
          </div>
        </div>
      )}

      {formError && (
        <div className="flex items-center gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-danger dark:border-red-900/50 dark:bg-red-950/30">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{formError}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
        <div>
          <Label htmlFor="email">{t.auth.emailLabel}</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1.5"
            required
          />
          <FieldError errors={fieldErrors} name="email" />
        </div>

        <div>
          <div className="flex items-center justify-between">
            <Label htmlFor="password">{t.auth.passwordLabel}</Label>
            <Link href="/forgot-password" className="text-xs font-medium text-brand hover:underline">
              {t.auth.forgotPassword}
            </Link>
          </div>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-1.5"
            required
          />
          <FieldError errors={fieldErrors} name="password" />
        </div>

        <Button type="submit" disabled={isPending || !supabaseReady} className="w-full">
          {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
          <span>{t.auth.signInButton}</span>
        </Button>
      </form>

      {demoReady && (
        <>
          <div className="relative py-1">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t border-border-hairline" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-surface px-2 text-ink-muted">{t.auth.orExplore}</span>
            </div>
          </div>

          <DemoLoginButton className="w-full" label={t.auth.tryLiveDemo} />
        </>
      )}

      <p className="text-center text-xs text-ink-secondary">
        {t.auth.newToLifeTracker}{" "}
        <Link href="/signup" className="font-medium text-brand hover:underline">
          {t.auth.createAnAccount}
        </Link>
      </p>
    </div>
  );
}

export function SignupForm({ supabaseReady }: { supabaseReady: boolean }) {
  const router = useRouter();
  const { t } = useLanguage();
  const [isPending, startTransition] = React.useTransition();
  const [fullName, setFullName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [formError, setFormError] = React.useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = React.useState<FieldErrors>();
  const [needsVerify, setNeedsVerify] = React.useState(false);

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);
    setFieldErrors(undefined);

    startTransition(async () => {
      const res = await signUpWithPassword({
        fullName,
        email,
        password,
        confirmPassword,
      });

      if (!res.ok) {
        setFormError(res.error.message);
        setFieldErrors(res.error.fieldErrors);
        return;
      }

      if (res.data.requiresEmailConfirmation) {
        setNeedsVerify(true);
        return;
      }

      router.push(res.data.redirectTo ?? "/onboarding");
      router.refresh();
    });
  }

  if (needsVerify) {
    return (
      <div className="space-y-4 text-center py-2">
        <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-emerald-50 text-positive">
          <CheckCircle2 className="h-5 w-5" />
        </div>
        <div>
          <h3 className="text-sm font-semibold text-ink">{t.auth.checkEmailTitle}</h3>
          <p className="mt-1 text-xs text-ink-secondary">
            {t.auth.checkEmailBodyPrefix} <span className="font-medium text-ink">{email}</span>.
          </p>
        </div>
        <Button variant="secondary" asChild className="w-full">
          <Link href="/login">{t.auth.backToSignIn}</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {formError && (
        <div className="flex items-center gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-danger dark:border-red-900/50 dark:bg-red-950/30">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{formError}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
        <div>
          <Label htmlFor="fullName">{t.auth.fullNameLabel}</Label>
          <Input
            id="fullName"
            type="text"
            autoComplete="name"
            placeholder="Alex Morgan"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="mt-1.5"
            required
          />
          <FieldError errors={fieldErrors} name="fullName" />
        </div>

        <div>
          <Label htmlFor="signup-email">{t.auth.emailLabel}</Label>
          <Input
            id="signup-email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1.5"
            required
          />
          <FieldError errors={fieldErrors} name="email" />
        </div>

        <div>
          <Label htmlFor="signup-password">{t.auth.passwordLabel}</Label>
          <Input
            id="signup-password"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-1.5"
            required
          />
          <FieldError errors={fieldErrors} name="password" />
        </div>

        <div>
          <Label htmlFor="confirmPassword">{t.auth.confirmPasswordLabel}</Label>
          <Input
            id="confirmPassword"
            type="password"
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className="mt-1.5"
            required
          />
          <FieldError errors={fieldErrors} name="confirmPassword" />
        </div>

        <Button type="submit" disabled={isPending || !supabaseReady} className="w-full">
          {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
          <span>{t.auth.createAccountButton}</span>
        </Button>
      </form>

      <p className="text-center text-xs text-ink-secondary">
        {t.auth.alreadyHaveAccount}{" "}
        <Link href="/login" className="font-medium text-brand hover:underline">
          {t.auth.signInLink}
        </Link>
      </p>
    </div>
  );
}

export function ForgotPasswordForm({ supabaseReady }: { supabaseReady: boolean }) {
  const { t } = useLanguage();
  const [isPending, startTransition] = React.useTransition();
  const [email, setEmail] = React.useState("");
  const [sent, setSent] = React.useState(false);
  const [fieldErrors, setFieldErrors] = React.useState<FieldErrors>();

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setFieldErrors(undefined);

    startTransition(async () => {
      const res = await requestPasswordReset({ email });
      if (!res.ok) {
        setFieldErrors(res.error.fieldErrors);
        return;
      }
      setSent(true);
    });
  }

  if (sent) {
    return (
      <div className="space-y-4 text-center py-2">
        <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-emerald-50 text-positive">
          <CheckCircle2 className="h-5 w-5" />
        </div>
        <p className="text-xs text-ink-secondary">
          {t.auth.resetSentPrefix} <span className="font-medium text-ink">{email}</span>,{" "}
          {t.auth.resetSentSuffix}
        </p>
        <Button variant="secondary" asChild className="w-full">
          <Link href="/login">{t.auth.backToSignIn}</Link>
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
      <div>
        <Label htmlFor="reset-email">{t.auth.accountEmailLabel}</Label>
        <Input
          id="reset-email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="mt-1.5"
          required
        />
        <FieldError errors={fieldErrors} name="email" />
      </div>

      <Button type="submit" disabled={isPending || !supabaseReady} className="w-full">
        {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
        <span>{t.auth.sendResetButton}</span>
      </Button>

      <p className="text-center text-xs text-ink-secondary">
        {t.auth.rememberedPassword}{" "}
        <Link href="/login" className="font-medium text-brand hover:underline">
          {t.auth.signInLink}
        </Link>
      </p>
    </form>
  );
}

export function ResetPasswordForm() {
  const router = useRouter();
  const { t } = useLanguage();
  const [isPending, startTransition] = React.useTransition();
  const [password, setPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [formError, setFormError] = React.useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = React.useState<FieldErrors>();

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);
    setFieldErrors(undefined);

    startTransition(async () => {
      const res = await updatePassword({ password, confirmPassword });
      if (!res.ok) {
        setFormError(res.error.message);
        setFieldErrors(res.error.fieldErrors);
        return;
      }
      router.push("/dashboard");
      router.refresh();
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
      {formError && (
        <div className="flex items-center gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-danger">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{formError}</span>
        </div>
      )}

      <div>
        <Label htmlFor="new-password">{t.auth.newPasswordLabel}</Label>
        <Input
          id="new-password"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="mt-1.5"
          required
        />
        <FieldError errors={fieldErrors} name="password" />
      </div>

      <div>
        <Label htmlFor="confirm-new-password">{t.auth.confirmNewPasswordLabel}</Label>
        <Input
          id="confirm-new-password"
          type="password"
          autoComplete="new-password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          className="mt-1.5"
          required
        />
        <FieldError errors={fieldErrors} name="confirmPassword" />
      </div>

      <Button type="submit" disabled={isPending} className="w-full">
        {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
        <span>{t.auth.updatePasswordButton}</span>
      </Button>
    </form>
  );
}
