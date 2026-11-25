"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { AlertTriangle, Check, Loader2, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { useLanguage } from "@/components/i18n/language-provider";
import { LanguageSwitcher } from "@/components/shared/language-switcher";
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
  const { t } = useLanguage();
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

      toast.success(t.settings.toastProfileSaved);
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
      toast.success(t.settings.toastThemeSaved);
    });
  }

  function handleSaveNotifications() {
    startTransition(async () => {
      const res = await updateNotificationPrefs(notifPrefs);
      if (!res.ok) {
        toast.error(res.error.message);
        return;
      }
      toast.success(t.settings.toastNotifSaved);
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
      toast.success(t.settings.toastPasswordSaved);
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
      toast.success(t.settings.toastAccountDeleted);
      router.push("/");
      router.refresh();
    });
  }

  const themeOptions: {
    value: "light" | "dark" | "system";
    label: string;
    desc: string;
  }[] = [
    { value: "light", label: t.settings.themeLight, desc: t.settings.themeLightDesc },
    { value: "dark", label: t.settings.themeDark, desc: t.settings.themeDarkDesc },
    { value: "system", label: t.settings.themeSystem, desc: t.settings.themeSystemDesc },
  ];

  const notifOptions = [
    {
      key: "budget_alerts",
      label: t.settings.notifBudgetLabel,
      desc: t.settings.notifBudgetDesc,
    },
    {
      key: "task_reminders",
      label: t.settings.notifTasksLabel,
      desc: t.settings.notifTasksDesc,
    },
    {
      key: "habit_reminders",
      label: t.settings.notifHabitsLabel,
      desc: t.settings.notifHabitsDesc,
    },
    {
      key: "daily_ai_brief",
      label: t.settings.notifAiLabel,
      desc: t.settings.notifAiDesc,
    },
  ] as const;

  return (
    <Tabs defaultValue="profile" className="w-full">
      <TabsList className="w-full justify-start overflow-x-auto">
        <TabsTrigger value="profile">{t.settings.tabProfile}</TabsTrigger>
        <TabsTrigger value="appearance">{t.settings.tabAppearance}</TabsTrigger>
        <TabsTrigger value="notifications">{t.settings.tabNotifications}</TabsTrigger>
        <TabsTrigger value="security">{t.settings.tabSecurity}</TabsTrigger>
      </TabsList>

      {/* Profile & Localization */}
      <TabsContent value="profile" className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle>{t.settings.languageCardTitle}</CardTitle>
            <CardDescription>{t.settings.languageCardDesc}</CardDescription>
          </CardHeader>
          <CardContent>
            <LanguageSwitcher
              variant="cards"
              showToast
              onLanguageChanged={(_, nextLocale) => {
                if (nextLocale) setLocale(nextLocale);
              }}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t.settings.profileCardTitle}</CardTitle>
            <CardDescription>{t.settings.profileCardDesc}</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveProfile} className="space-y-4 max-w-xl">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="set-name">{t.settings.fullName}</Label>
                  <Input
                    id="set-name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="mt-1.5"
                  />
                </div>
                <div>
                  <Label htmlFor="set-email">{t.settings.accountEmail}</Label>
                  <Input id="set-email" value={email} disabled className="mt-1.5 bg-subtle" />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="set-tz">{t.settings.timezone}</Label>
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
                  <Label htmlFor="set-currency">{t.settings.baseCurrency}</Label>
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
                  <Label htmlFor="set-locale">{t.settings.numberLocale}</Label>
                  <Select value={locale} onValueChange={setLocale}>
                    <SelectTrigger id="set-locale" className="mt-1.5">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="en-US">English (US)</SelectItem>
                      <SelectItem value="en-GB">English (UK)</SelectItem>
                      <SelectItem value="id-ID">Bahasa Indonesia (ID)</SelectItem>
                      <SelectItem value="de-DE">German (DE)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label htmlFor="set-week">{t.settings.weekStartsOn}</Label>
                  <Select
                    value={weekStartsOn}
                    onValueChange={(val) => setWeekStartsOn(val === "0" ? "0" : "1")}
                  >
                    <SelectTrigger id="set-week" className="mt-1.5">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="1">{t.settings.monday}</SelectItem>
                      <SelectItem value="0">{t.settings.sunday}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <Button type="submit" disabled={isPending}>
                {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{t.settings.savePreferences}</span>
              </Button>
            </form>
          </CardContent>
        </Card>
      </TabsContent>

      {/* Appearance */}
      <TabsContent value="appearance">
        <Card>
          <CardHeader>
            <CardTitle>{t.settings.appearanceTitle}</CardTitle>
            <CardDescription>{t.settings.appearanceDesc}</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-3 max-w-2xl">
            {themeOptions.map((option) => {
              const active = selectedTheme === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => handleThemeChange(option.value)}
                  className={`flex items-center justify-between rounded-lg border p-4 text-left transition-colors cursor-pointer ${
                    active
                      ? "border-brand bg-brand-subtle/60 text-brand"
                      : "border-border-hairline bg-surface hover:bg-subtle text-ink"
                  }`}
                >
                  <div>
                    <p className="text-sm font-semibold">{option.label}</p>
                    <p className="text-xs text-ink-secondary">{option.desc}</p>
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
            <CardTitle>{t.settings.notifTitle}</CardTitle>
            <CardDescription>{t.settings.notifDesc}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 max-w-xl">
            {notifOptions.map((item) => (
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
              <span>{t.settings.saveNotifications}</span>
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
                <CardTitle>{t.settings.securityTitle}</CardTitle>
                <CardDescription>{t.settings.securityDesc}</CardDescription>
              </div>
              {profile.is_demo && <Badge variant="warning">{t.settings.demoProtected}</Badge>}
            </div>
          </CardHeader>
          <CardContent>
            {profile.is_demo ? (
              <p className="text-xs text-ink-secondary">{t.settings.demoSecurityNote}</p>
            ) : (
              <form onSubmit={handleChangePassword} className="space-y-3.5 max-w-md">
                <div>
                  <Label htmlFor="sec-pw">{t.settings.newPassword}</Label>
                  <Input
                    id="sec-pw"
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="mt-1.5"
                  />
                </div>
                <div>
                  <Label htmlFor="sec-pw2">{t.settings.confirmNewPassword}</Label>
                  <Input
                    id="sec-pw2"
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="mt-1.5"
                  />
                </div>
                <Button type="submit" disabled={isPending}>
                  {t.settings.updatePassword}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t.settings.exportTitle}</CardTitle>
            <CardDescription>{t.settings.exportDesc}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" asChild>
              <a href="/api/reports/export?scope=all&format=json">{t.settings.downloadJson}</a>
            </Button>
            <Button variant="secondary" size="sm" asChild>
              <a href="/api/reports/export?scope=transactions&format=csv">{t.settings.exportCsv}</a>
            </Button>
          </CardContent>
        </Card>

        {!profile.is_demo && (
          <Card className="border-red-200 dark:border-red-900/50">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-danger">
                <ShieldAlert className="h-4 w-4" />
                <span>{t.settings.dangerTitle}</span>
              </CardTitle>
              <CardDescription>{t.settings.dangerDesc}</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleDeleteAccount} className="space-y-3 max-w-md">
                <div className="flex items-center gap-2 text-xs text-ink-secondary">
                  <AlertTriangle className="h-4 w-4 text-warning shrink-0" />
                  <span>
                    {t.settings.dangerConfirmPrefix}{" "}
                    <code className="font-mono text-ink">{email}</code>{" "}
                    {t.settings.dangerConfirmSuffix}
                  </span>
                </div>
                <Input
                  value={confirmDeleteEmail}
                  onChange={(e) => setConfirmDeleteEmail(e.target.value)}
                  placeholder={email}
                />
                <Button type="submit" variant="destructive" disabled={isPending}>
                  {t.settings.deleteAccountBtn}
                </Button>
              </form>
            </CardContent>
          </Card>
        )}
      </TabsContent>
    </Tabs>
  );
}
