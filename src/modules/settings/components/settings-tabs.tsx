"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { AlertTriangle, Check, Loader2, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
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
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { COMMON_TIMEZONES, SUPPORTED_CURRENCIES } from "@/lib/dates";
import {
  changeAccountPassword,
  deleteOwnAccount,
  updateNotificationPrefs,
  updateProfileSettings,
  updateThemePreference,
} from "@/modules/settings/actions";
import type { UserProfile } from "@/modules/settings/queries";

type SettingsTabsProps = {
  profile: UserProfile;
  email: string;
};

export function SettingsTabs({ profile, email }: SettingsTabsProps) {
  const router = useRouter();
  const { setTheme } = useTheme();
  const [isPending, startTransition] = React.useTransition();

  const [fullName, setFullName] = React.useState(profile.full_name);
  const [timezone, setTimezone] = React.useState(profile.timezone);
  const [locale, setLocale] = React.useState(profile.locale);
  const [currency, setCurrency] = React.useState(profile.currency);
  const [weekStartsOn, setWeekStartsOn] = React.useState<"0" | "1">(
    profile.week_starts_on === 0 ? "0" : "1",
  );

  const [selectedTheme, setSelectedTheme] = React.useState<"light" | "dark" | "system">(
    profile.theme,
  );

  const [notifPrefs, setNotifPrefs] = React.useState(profile.notification_prefs);

  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [confirmDeleteEmail, setConfirmDeleteEmail] = React.useState("");

  function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await updateProfileSettings({
        fullName,
        timezone,
        locale,
        currency,
        weekStartsOn: weekStartsOn === "0" ? 0 : 1,
      });

      if (!res.ok) {
        toast.error(res.error.message);
        return;
      }

      toast.success("Profile settings updated");
      router.refresh();
    });
  }

  function handleThemeChange(nextTheme: "light" | "dark" | "system") {
    setSelectedTheme(nextTheme);
    setTheme(nextTheme);
    startTransition(async () => {
      const res = await updateThemePreference({ theme: nextTheme });
      if (!res.ok) {
        toast.error(res.error.message);
        return;
      }
      toast.success("Theme updated");
    });
  }

  function handleSaveNotifications() {
    startTransition(async () => {
      const res = await updateNotificationPrefs(notifPrefs);
      if (!res.ok) {
        toast.error(res.error.message);
        return;
      }
      toast.success("Notification preferences saved");
      router.refresh();
    });
  }

  function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await changeAccountPassword({ newPassword, confirmPassword });
      if (!res.ok) {
        toast.error(res.error.message);
        return;
      }
      setNewPassword("");
      setConfirmPassword("");
      toast.success("Password updated");
    });
  }

  function handleDeleteAccount(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await deleteOwnAccount({ confirmationEmail: confirmDeleteEmail });
      if (!res.ok) {
        toast.error(res.error.message);
        return;
      }
      toast.success("Account deleted");
      router.push("/");
      router.refresh();
    });
  }

  return (
    <Tabs defaultValue="profile" className="w-full">
      <TabsList className="w-full justify-start overflow-x-auto">
        <TabsTrigger value="profile">Profile & Localization</TabsTrigger>
        <TabsTrigger value="appearance">Appearance</TabsTrigger>
        <TabsTrigger value="notifications">Notifications</TabsTrigger>
        <TabsTrigger value="security">Security & Data</TabsTrigger>
      </TabsList>

      {/* Profile & Localization */}
      <TabsContent value="profile">
        <Card>
          <CardHeader>
            <CardTitle>Profile & Localization</CardTitle>
            <CardDescription>
              Configure your display name, IANA timezone for habit/ledger days, and base currency.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveProfile} className="space-y-4 max-w-xl">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="set-name">Full Name</Label>
                  <Input
                    id="set-name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="mt-1.5"
                  />
                </div>
                <div>
                  <Label htmlFor="set-email">Account Email</Label>
                  <Input id="set-email" value={email} disabled className="mt-1.5 bg-subtle" />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="set-tz">Timezone (IANA)</Label>
                  <Select value={timezone} onValueChange={setTimezone}>
                    <SelectTrigger id="set-tz" className="mt-1.5">
                      <SelectValue />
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
                  <Label htmlFor="set-currency">Base Currency</Label>
                  <Select value={currency} onValueChange={setCurrency}>
                    <SelectTrigger id="set-currency" className="mt-1.5">
                      <SelectValue />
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
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="set-locale">Number & Date Locale</Label>
                  <Select value={locale} onValueChange={setLocale}>
                    <SelectTrigger id="set-locale" className="mt-1.5">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="en-US">English (US)</SelectItem>
                      <SelectItem value="en-GB">English (UK)</SelectItem>
                      <SelectItem value="id-ID">Indonesian (ID)</SelectItem>
                      <SelectItem value="de-DE">German (DE)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label htmlFor="set-week">Week Starts On</Label>
                  <Select
                    value={weekStartsOn}
                    onValueChange={(val) => setWeekStartsOn(val === "0" ? "0" : "1")}
                  >
                    <SelectTrigger id="set-week" className="mt-1.5">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="1">Monday</SelectItem>
                      <SelectItem value="0">Sunday</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <Button type="submit" disabled={isPending}>
                {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Save Preferences</span>
              </Button>
            </form>
          </CardContent>
        </Card>
      </TabsContent>

      {/* Appearance */}
      <TabsContent value="appearance">
        <Card>
          <CardHeader>
            <CardTitle>Appearance</CardTitle>
            <CardDescription>
              LifeTracker defaults to Swiss Light UI. Switch themes anytime; preference persists to
              your profile.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-3 max-w-2xl">
            {(["light", "dark", "system"] as const).map((option) => {
              const active = selectedTheme === option;
              return (
                <button
                  key={option}
                  type="button"
                  onClick={() => handleThemeChange(option)}
                  className={`flex items-center justify-between rounded-lg border p-4 text-left transition-colors cursor-pointer ${
                    active
                      ? "border-brand bg-brand-subtle/60 text-brand"
                      : "border-border-hairline bg-surface hover:bg-subtle text-ink"
                  }`}
                >
                  <div>
                    <p className="text-sm font-semibold capitalize">{option}</p>
                    <p className="text-xs text-ink-secondary">
                      {option === "light" && "Crisp default light palette"}
                      {option === "dark" && "High-contrast slate dark mode"}
                      {option === "system" && "Match OS preference"}
                    </p>
                  </div>
                  {active && <Check className="h-4 w-4 shrink-0" />}
                </button>
              );
            })}
          </CardContent>
        </Card>
      </TabsContent>

      {/* Notifications */}
      <TabsContent value="notifications">
        <Card>
          <CardHeader>
            <CardTitle>Notification Preferences</CardTitle>
            <CardDescription>
              Control which automated reminders and alerts populate your in-app inbox.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 max-w-xl">
            {(
              [
                {
                  key: "budget_alerts",
                  label: "Monthly Budget Alerts",
                  desc: "Notify when category spending hits your warning threshold or 100%.",
                },
                {
                  key: "task_reminders",
                  label: "Task Deadlines",
                  desc: "Surface upcoming due tasks in notifications and daily dashboard triage.",
                },
                {
                  key: "habit_reminders",
                  label: "Habit Schedule Prompts",
                  desc: "Include scheduled habit check-ins in your daily notification summary.",
                },
                {
                  key: "daily_ai_brief",
                  label: "AI Daily Brief",
                  desc: "Generate one cached daily overview summarizing tasks, habits, and cashflow.",
                },
              ] as const
            ).map((item) => (
              <div
                key={item.key}
                className="flex items-center justify-between gap-4 rounded-lg border border-border-hairline p-3.5"
              >
                <div>
                  <p className="text-sm font-medium text-ink">{item.label}</p>
                  <p className="text-xs text-ink-secondary">{item.desc}</p>
                </div>
                <Switch
                  checked={notifPrefs[item.key]}
                  aria-label={item.label}
                  onCheckedChange={(checked) =>
                    setNotifPrefs((prev) => ({ ...prev, [item.key]: checked }))
                  }
                />
              </div>
            ))}

            <Button type="button" disabled={isPending} onClick={handleSaveNotifications}>
              {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>Save Notification Settings</span>
            </Button>
          </CardContent>
        </Card>
      </TabsContent>

      {/* Security & Data */}
      <TabsContent value="security" className="space-y-4">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Password & Security</CardTitle>
                <CardDescription>Manage credentials for your LifeTracker account.</CardDescription>
              </div>
              {profile.is_demo && <Badge variant="warning">Demo Account Protected</Badge>}
            </div>
          </CardHeader>
          <CardContent>
            {profile.is_demo ? (
              <p className="text-xs text-ink-secondary">
                Password updates and account deletion are disabled on the shared Demo Workspace.
              </p>
            ) : (
              <form onSubmit={handleChangePassword} className="space-y-3.5 max-w-md">
                <div>
                  <Label htmlFor="sec-pw">New Password</Label>
                  <Input
                    id="sec-pw"
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="mt-1.5"
                  />
                </div>
                <div>
                  <Label htmlFor="sec-pw2">Confirm New Password</Label>
                  <Input
                    id="sec-pw2"
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="mt-1.5"
                  />
                </div>
                <Button type="submit" disabled={isPending}>
                  Update Password
                </Button>
              </form>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Data Portability & Export</CardTitle>
            <CardDescription>
              Download a full JSON archive of your profile, wallets, ledger, tasks, habits, goals,
              and events.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" asChild>
              <a href="/api/reports/export?scope=all&format=json">Download Full Archive (JSON)</a>
            </Button>
            <Button variant="secondary" size="sm" asChild>
              <a href="/api/reports/export?scope=transactions&format=csv">
                Export Transactions (CSV)
              </a>
            </Button>
          </CardContent>
        </Card>

        {!profile.is_demo && (
          <Card className="border-red-200 dark:border-red-900/50">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-danger">
                <ShieldAlert className="h-4 w-4" />
                <span>Danger Zone — Delete Account</span>
              </CardTitle>
              <CardDescription>
                Permanently deletes your user record and cascades across all tasks, transactions,
                habits, goals, and AI logs.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleDeleteAccount} className="space-y-3 max-w-md">
                <div className="flex items-center gap-2 text-xs text-ink-secondary">
                  <AlertTriangle className="h-4 w-4 text-warning shrink-0" />
                  <span>
                    Type <code className="font-mono text-ink">{email}</code> to confirm permanent
                    deletion.
                  </span>
                </div>
                <Input
                  value={confirmDeleteEmail}
                  onChange={(e) => setConfirmDeleteEmail(e.target.value)}
                  placeholder={email}
                />
                <Button type="submit" variant="destructive" disabled={isPending}>
                  Permanently Delete Account
                </Button>
              </form>
            </CardContent>
          </Card>
        )}
      </TabsContent>
    </Tabs>
  );
}
