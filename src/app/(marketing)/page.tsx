import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  CalendarDays,
  CheckSquare,
  Database,
  Lock,
  Repeat,
  ShieldCheck,
  Sparkles,
  Target,
  Wallet,
} from "lucide-react";
import { BrandLogo } from "@/components/shared/brand-logo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { isDemoConfigured } from "@/lib/env";
import { DemoLoginButton } from "@/modules/auth/components/demo-login-button";

export const dynamic = "force-dynamic";

const ECOSYSTEM_MODULES = [
  {
    icon: CheckSquare,
    title: "Tasks & Focus",
    description:
      "Kanban, List, and Calendar views with dependencies, subtasks, recurring tasks, and a single-active focus timer.",
  },
  {
    icon: Wallet,
    title: "Personal Finance",
    description:
      "Multi-wallet ledger, atomic transfers, fixed-precision numeric storage, monthly budget alerts, savings, and debts.",
  },
  {
    icon: Repeat,
    title: "Habits & Routines",
    description:
      "Rolling 30-day consistency and compassionate grace-day streaks that respect rest days instead of punishing life events.",
  },
  {
    icon: Target,
    title: "Goals & Milestones",
    description:
      "Connect daily tasks, habits, and savings balances directly into short-term and long-term progress tracking.",
  },
  {
    icon: CalendarDays,
    title: "Unified Calendar",
    description:
      "Day, Week, and Month timelines projecting events, scheduled tasks, habits, bills, and deadlines with overlap checks.",
  },
  {
    icon: Sparkles,
    title: "Grounded AI Copilot",
    description:
      "Gemini assistant scoped strictly to your session reads—separating verified metrics from suggestions with two-step confirmations.",
  },
];

export default function LandingPage() {
  const demoReady = isDemoConfigured();

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <header className="sticky top-0 z-30 border-b border-border-hairline bg-surface/95 backdrop-blur-xs">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 md:px-6">
          <BrandLogo href="/" />
          <nav aria-label="Landing navigation" className="hidden md:flex items-center gap-6 text-sm text-ink-secondary">
            <a href="#ecosystem" className="hover:text-ink transition-colors">
              Modules
            </a>
            <a href="#security" className="hover:text-ink transition-colors">
              Architecture
            </a>
            <Link href="/reports" className="hover:text-ink transition-colors">
              Analytics
            </Link>
          </nav>
          <div className="flex items-center gap-2.5">
            <Button variant="ghost" size="sm" asChild>
              <Link href="/login">Sign In</Link>
            </Button>
            <Button size="sm" asChild>
              <Link href="/signup">Get Started</Link>
            </Button>
          </div>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="mx-auto max-w-6xl px-4 pt-14 pb-12 md:px-6 md:pt-20 md:pb-16">
          <div className="mx-auto max-w-3xl text-center">
            <Badge variant="brand" className="mb-4">
              Personal Life Operating System
            </Badge>
            <h1 className="text-3xl font-semibold tracking-tight text-ink sm:text-5xl sm:leading-[1.12]">
              One platform to understand, organize, and improve your life.
            </h1>
            <p className="mt-4 text-base text-ink-secondary sm:text-lg">
              Tasks, personal finances, compassionate habits, long-term goals, scheduling, and a
              grounded Gemini assistant—unified on one relational backbone instead of disconnected
              apps.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Button size="lg" asChild>
                <Link href="/signup">
                  <span>Get Started Free</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              {demoReady ? (
                <DemoLoginButton size="lg" variant="secondary" label="Try Live Demo" />
              ) : (
                <Button size="lg" variant="secondary" asChild>
                  <Link href="/login">Explore Workspace</Link>
                </Button>
              )}
            </div>
          </div>

          {/* Product Preview */}
          <div className="mt-12 rounded-xl border border-border-hairline bg-surface p-2 shadow-[0_12px_32px_-8px_rgba(15,23,42,0.08)]">
            <Image
              src="/images/main-dashboard.png"
              alt="LifeTracker minimalist light dashboard showing tasks, monthly balance, habit consistency, goals, and AI daily brief"
              width={1408}
              height={768}
              priority
              className="h-auto w-full rounded-lg border border-border-hairline"
            />
          </div>
        </section>

        {/* Connected Ecosystem */}
        <section id="ecosystem" className="border-t border-border-hairline bg-surface py-16">
          <div className="mx-auto max-w-6xl px-4 md:px-6">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-wider text-brand">
                Connected Life Graph
              </p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
                Six core workspaces sharing one source of truth
              </h2>
              <p className="mt-2 text-sm text-ink-secondary">
                Completing a task advances a goal milestone. Logging an expense checks monthly
                budgets and updates net worth. Calendar timelines project everything without
                duplication.
              </p>
            </div>

            <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {ECOSYSTEM_MODULES.map((mod) => {
                const Icon = mod.icon;
                return (
                  <Card key={mod.title} className="bg-canvas/50">
                    <CardContent className="p-5">
                      <div className="flex h-9 w-9 items-center justify-center rounded-md border border-border-hairline bg-surface text-brand">
                        <Icon className="h-4 w-4" strokeWidth={1.75} />
                      </div>
                      <h3 className="mt-4 text-sm font-semibold text-ink">{mod.title}</h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
                        {mod.description}
                      </p>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>
        </section>

        {/* Engineering & Security Guarantees */}
        <section id="security" className="border-t border-border-hairline py-16">
          <div className="mx-auto max-w-6xl px-4 md:px-6">
            <div className="grid gap-6 md:grid-cols-3">
              <Card>
                <CardContent className="p-5">
                  <ShieldCheck className="h-5 w-5 text-positive" strokeWidth={1.75} />
                  <h3 className="mt-3 text-sm font-semibold text-ink">
                    Forced Row Level Security
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-ink-secondary">
                    All 28 PostgreSQL tables enforce tenant-scoped RLS policies tied to{" "}
                    <code className="font-mono">auth.uid()</code> with zero client-exposed service
                    keys.
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-5">
                  <Database className="h-5 w-5 text-brand" strokeWidth={1.75} />
                  <h3 className="mt-3 text-sm font-semibold text-ink">
                    Fixed-Precision Accounting
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-ink-secondary">
                    Monetary balances store exact <code className="font-mono">NUMERIC(15,2)</code>{" "}
                    values in PostgreSQL and compute in integer minor units in TypeScript.
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-5">
                  <Lock className="h-5 w-5 text-ink-secondary" strokeWidth={1.75} />
                  <h3 className="mt-3 text-sm font-semibold text-ink">
                    Human-Confirmed AI Actions
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-ink-secondary">
                    Gemini never writes directly to your database. Every proposed task, event, or
                    budget update stays pending until explicitly confirmed.
                  </p>
                </CardContent>
              </Card>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-border-hairline bg-surface py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 text-xs text-ink-muted sm:flex-row md:px-6">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-brand" />
            <span>LifeTracker — Personal Life Management Platform</span>
          </div>
          <div className="flex items-center gap-4">
            <Link href="/login" className="hover:text-ink transition-colors">
              Sign In
            </Link>
            <Link href="/signup" className="hover:text-ink transition-colors">
              Sign Up
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
