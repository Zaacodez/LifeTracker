"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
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
            <p className="font-semibold">Supabase environment not configured</p>
            <p className="mt-0.5 opacity-90">
              Copy <code className="font-mono">.env.example</code> to{" "}
              <code className="font-mono">.env.local</code> and add your Supabase URL & anon key
              to enable authentication.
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
          <Label htmlFor="email">Email</Label>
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
            <Label htmlFor="password">Password</Label>
            <Link href="/forgot-password" className="text-xs font-medium text-brand hover:underline">
              Forgot password?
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
          <span>Sign In</span>
        </Button>
      </form>

      {demoReady && (
        <>
          <div className="relative py-1">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t border-border-hairline" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-surface px-2 text-ink-muted">or explore</span>
            </div>
          </div>

          <DemoLoginButton className="w-full" label="Try Live Demo Account" />
        </>
      )}

      <p className="text-center text-xs text-ink-secondary">
        New to LifeTracker?{" "}
        <Link href="/signup" className="font-medium text-brand hover:underline">
          Create an account
        </Link>
      </p>
    </div>
  );
}

export function SignupForm({ supabaseReady }: { supabaseReady: boolean }) {
  const router = useRouter();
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
          <h3 className="text-sm font-semibold text-ink">Check your email</h3>
          <p className="mt-1 text-xs text-ink-secondary">
            We sent a confirmation link to <span className="font-medium text-ink">{email}</span>.
          </p>
        </div>
        <Button variant="secondary" asChild className="w-full">
          <Link href="/login">Back to Sign In</Link>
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
          <Label htmlFor="fullName">Full Name</Label>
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
          <Label htmlFor="signup-email">Email</Label>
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
          <Label htmlFor="signup-password">Password</Label>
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
          <Label htmlFor="confirmPassword">Confirm Password</Label>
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
          <span>Create Account</span>
        </Button>
      </form>

      <p className="text-center text-xs text-ink-secondary">
        Already have an account?{" "}
        <Link href="/login" className="font-medium text-brand hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  );
}

export function ForgotPasswordForm({ supabaseReady }: { supabaseReady: boolean }) {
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
          If an account exists for <span className="font-medium text-ink">{email}</span>, a reset
          link has been sent.
        </p>
        <Button variant="secondary" asChild className="w-full">
          <Link href="/login">Back to Sign In</Link>
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
      <div>
        <Label htmlFor="reset-email">Account Email</Label>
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
        <span>Send Reset Link</span>
      </Button>

      <p className="text-center text-xs text-ink-secondary">
        Remembered your password?{" "}
        <Link href="/login" className="font-medium text-brand hover:underline">
          Sign in
        </Link>
      </p>
    </form>
  );
}

export function ResetPasswordForm() {
  const router = useRouter();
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
        <Label htmlFor="new-password">New Password</Label>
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
        <Label htmlFor="confirm-new-password">Confirm New Password</Label>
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
        <span>Update Password</span>
      </Button>
    </form>
  );
}
