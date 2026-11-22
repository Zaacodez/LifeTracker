"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { COMMON_TIMEZONES, SUPPORTED_CURRENCIES } from "@/lib/dates";
import { completeOnboarding } from "@/modules/auth/actions";

type OnboardingWizardProps = {
  initialName: string;
  initialTimezone: string;
  initialCurrency: string;
};

export function OnboardingWizard({
  initialName,
  initialTimezone,
  initialCurrency,
}: OnboardingWizardProps) {
  const router = useRouter();
  const [step, setStep] = React.useState<1 | 2 | 3>(1);
  const [isPending, startTransition] = React.useTransition();

  const [fullName, setFullName] = React.useState(initialName);
  const [timezone, setTimezone] = React.useState(initialTimezone || "UTC");
  const [currency, setCurrency] = React.useState(initialCurrency || "USD");
  const [starterAccountName, setStarterAccountName] = React.useState("Primary Checking");
  const [starterAccountBalance, setStarterAccountBalance] = React.useState("");
  const [starterGoalTitle, setStarterGoalTitle] = React.useState("");

  React.useEffect(() => {
    try {
      const detectedTz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (detectedTz && COMMON_TIMEZONES.includes(detectedTz as (typeof COMMON_TIMEZONES)[number])) {
        setTimezone(detectedTz);
      }
    } catch {
      // Keep default timezone when browser Intl resolution fails
    }
  }, []);

  function handleFinish(skipOptional = false) {
    startTransition(async () => {
      const res = await completeOnboarding({
        fullName,
        timezone,
        locale: "en-US",
        currency,
        starterAccountName: skipOptional ? "" : starterAccountName,
        starterAccountBalance: skipOptional ? "" : starterAccountBalance,
        starterGoalTitle: skipOptional ? "" : starterGoalTitle,
      });

      if (!res.ok) {
        toast.error(res.error.message);
        return;
      }

      toast.success("Workspace configured");
      router.push(res.data.redirectTo);
      router.refresh();
    });
  }

  return (
    <Card className="w-full max-w-lg">
      <CardHeader>
        <div className="flex items-center justify-between text-xs font-medium text-ink-muted">
          <span>Step {step} of 3</span>
          <span className="font-mono tabular-nums">{Math.round((step / 3) * 100)}%</span>
        </div>
        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-subtle">
          <div
            className="h-full bg-brand transition-all duration-200"
            style={{ width: `${(step / 3) * 100}%` }}
          />
        </div>
        <CardTitle className="pt-3 text-lg">
          {step === 1 && "Personalize your workspace"}
          {step === 2 && "Add your first wallet (optional)"}
          {step === 3 && "Set an initial goal (optional)"}
        </CardTitle>
        <CardDescription>
          {step === 1 &&
            "Timezone and base currency anchor your habit days, calendar windows, and ledger precision."}
          {step === 2 && "Track checking, savings, or cash balances with exact fixed-precision accounting."}
          {step === 3 && "Connect daily tasks, habits, and savings to one meaningful objective."}
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {step === 1 && (
          <>
            <div>
              <Label htmlFor="ob-name">Display Name</Label>
              <Input
                id="ob-name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Alex Morgan"
                className="mt-1.5"
              />
            </div>

            <div>
              <Label htmlFor="ob-tz">Timezone</Label>
              <Select value={timezone} onValueChange={setTimezone}>
                <SelectTrigger id="ob-tz" className="mt-1.5">
                  <SelectValue placeholder="Select timezone" />
                </SelectTrigger>
                <SelectContent>
                  {COMMON_TIMEZONES.map((tz) => (
                    <SelectItem key={tz} value={tz}>
                      {tz}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label htmlFor="ob-currency">Base Currency</Label>
              <Select value={currency} onValueChange={setCurrency}>
                <SelectTrigger id="ob-currency" className="mt-1.5">
                  <SelectValue placeholder="Select currency" />
                </SelectTrigger>
                <SelectContent>
                  {SUPPORTED_CURRENCIES.map((item) => (
                    <SelectItem key={item.code} value={item.code}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex justify-end pt-2">
              <Button
                type="button"
                onClick={() => {
                  if (!fullName.trim()) {
                    toast.error("Please enter your name");
                    return;
                  }
                  setStep(2);
                }}
              >
                <span>Continue</span>
                <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <div>
              <Label htmlFor="ob-wallet">Wallet Name</Label>
              <Input
                id="ob-wallet"
                value={starterAccountName}
                onChange={(e) => setStarterAccountName(e.target.value)}
                placeholder="Primary Checking"
                className="mt-1.5"
              />
            </div>

            <div>
              <Label htmlFor="ob-balance">Starting Balance ({currency})</Label>
              <Input
                id="ob-balance"
                inputMode="decimal"
                value={starterAccountBalance}
                onChange={(e) => setStarterAccountBalance(e.target.value)}
                placeholder="0.00"
                className="mt-1.5 font-mono tabular-nums"
              />
            </div>

            <div className="flex items-center justify-between pt-2">
              <Button type="button" variant="ghost" onClick={() => setStep(1)}>
                <ArrowLeft className="h-4 w-4" />
                <span>Back</span>
              </Button>
              <div className="flex items-center gap-2">
                <Button type="button" variant="secondary" onClick={() => setStep(3)}>
                  Skip
                </Button>
                <Button type="button" onClick={() => setStep(3)}>
                  <span>Continue</span>
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </>
        )}

        {step === 3 && (
          <>
            <div>
              <Label htmlFor="ob-goal">First Goal Title</Label>
              <Input
                id="ob-goal"
                value={starterGoalTitle}
                onChange={(e) => setStarterGoalTitle(e.target.value)}
                placeholder="e.g., Build 3-Month Emergency Fund"
                className="mt-1.5"
              />
            </div>

            <div className="flex items-center justify-between pt-2">
              <Button type="button" variant="ghost" onClick={() => setStep(2)}>
                <ArrowLeft className="h-4 w-4" />
                <span>Back</span>
              </Button>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  disabled={isPending}
                  onClick={() => handleFinish(true)}
                >
                  Skip & Enter
                </Button>
                <Button
                  type="button"
                  disabled={isPending}
                  onClick={() => handleFinish(false)}
                >
                  {isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Check className="h-4 w-4" />
                  )}
                  <span>Finish Setup</span>
                </Button>
              </div>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
