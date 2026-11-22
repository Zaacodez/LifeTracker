"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  CalendarPlus,
  CheckCheck,
  CheckSquare,
  Plus,
  Repeat,
  Search,
  Sparkles,
  Square,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { markNotificationRead } from "@/modules/dashboard/actions";
import type { UserNotification } from "@/modules/settings/queries";
import { stopTimer } from "@/modules/tasks/actions";
import type { ActiveTimerInfo } from "@/modules/tasks/queries";
import { formatDurationSeconds } from "@/modules/tasks/service";
import { useUIStore } from "@/stores/ui-store";
import { resolvePageTitle } from "./nav-items";

type TopBarProps = {
  notifications: UserNotification[];
  activeTimer: ActiveTimerInfo | null;
};

export function TopBar({ notifications, activeTimer }: TopBarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [isPending, startTransition] = React.useTransition();
  const [elapsedSec, setElapsedSec] = React.useState(0);
  const { setCommandPaletteOpen, setAiDrawerOpen, setAiContextModule } = useUIStore();
  const { title, moduleKey } = resolvePageTitle(pathname);

  const unreadCount = notifications.filter((item) => !item.read_at).length;

  React.useEffect(() => {
    setAiContextModule(moduleKey);
  }, [moduleKey, setAiContextModule]);

  React.useEffect(() => {
    if (!activeTimer) {
      setElapsedSec(0);
      return;
    }
    const tick = () =>
      setElapsedSec(
        Math.max(0, Math.floor((Date.now() - new Date(activeTimer.startedAt).getTime()) / 1000)),
      );
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [activeTimer]);

  function handleStopActiveTimer() {
    if (!activeTimer) return;
    startTransition(async () => {
      const res = await stopTimer(activeTimer.id);
      if (!res.ok) toast.error(res.error.message);
      else {
        toast.success(`Focus session saved (${formatDurationSeconds(res.data.durationSeconds)})`);
        router.refresh();
      }
    });
  }

  function handleMarkRead(id?: string) {
    startTransition(async () => {
      const res = await markNotificationRead(id);
      if (!res.ok) {
        toast.error(res.error.message);
        return;
      }
      router.refresh();
    });
  }

  return (
    <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-border-hairline bg-surface px-4 md:px-6">
      <div className="flex items-center gap-3 min-w-0">
        <h1 className="truncate text-[15px] font-semibold tracking-tight text-ink">{title}</h1>
      </div>

      <div className="flex items-center gap-2">
        {activeTimer && (
          <div className="hidden lg:inline-flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs text-positive dark:border-emerald-900 dark:bg-emerald-950/40">
            <span className="h-1.5 w-1.5 rounded-full bg-positive animate-pulse" />
            <span className="font-mono font-semibold tabular-nums">
              {formatDurationSeconds(elapsedSec)}
            </span>
            <span className="max-w-[110px] truncate text-ink">{activeTimer.taskTitle}</span>
            <button
              type="button"
              disabled={isPending}
              onClick={handleStopActiveTimer}
              aria-label="Stop focus timer"
              className="rounded p-0.5 text-danger hover:bg-surface cursor-pointer"
            >
              <Square className="h-3 w-3 fill-current" />
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={() => setCommandPaletteOpen(true)}
          aria-label="Open command palette"
          className="flex h-9 items-center gap-2 rounded-md border border-border-hairline bg-canvas px-2.5 text-xs text-ink-muted hover:bg-subtle hover:text-ink transition-colors cursor-pointer sm:w-56 sm:justify-between"
        >
          <span className="inline-flex items-center gap-1.5 truncate">
            <Search className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
            <span className="hidden sm:inline truncate">Search or command…</span>
          </span>
          <kbd className="hidden sm:inline-flex items-center rounded border border-border-hairline bg-surface px-1.5 py-0.5 font-mono text-[10px] font-medium text-ink-secondary">
            ⌘K
          </kbd>
        </button>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button size="sm" className="h-9 gap-1.5">
              <Plus className="h-4 w-4" strokeWidth={2} />
              <span className="hidden sm:inline">Quick Add</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52">
            <DropdownMenuLabel>Create across modules</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link href="/tasks?new=1">
                <CheckSquare className="h-4 w-4 text-ink-secondary" />
                <span>New Task</span>
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href="/finance?new=1">
                <Wallet className="h-4 w-4 text-ink-secondary" />
                <span>Log Transaction</span>
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href="/habits?new=1">
                <Repeat className="h-4 w-4 text-ink-secondary" />
                <span>New Habit</span>
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href="/calendar?new=1">
                <CalendarPlus className="h-4 w-4 text-ink-secondary" />
                <span>Schedule Event</span>
              </Link>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="secondary"
              size="icon"
              aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ""}`}
              className="relative"
            >
              <Bell className="h-4 w-4" strokeWidth={1.75} />
              {unreadCount > 0 && (
                <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-brand" />
              )}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-80 p-0">
            <div className="flex items-center justify-between border-b border-border-hairline px-3 py-2.5">
              <span className="text-xs font-semibold text-ink">Notifications</span>
              {unreadCount > 0 && (
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => handleMarkRead()}
                  className="inline-flex items-center gap-1 text-xs font-medium text-brand hover:underline cursor-pointer disabled:opacity-50"
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  Mark all read
                </button>
              )}
            </div>
            <div className="max-h-72 overflow-y-auto">
              {notifications.length === 0 ? (
                <p className="px-3 py-6 text-center text-xs text-ink-muted">
                  No notifications yet. Budget alerts and due reminders appear here.
                </p>
              ) : (
                notifications.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      if (!item.read_at) handleMarkRead(item.id);
                      if (item.action_url) router.push(item.action_url);
                    }}
                    className={cn(
                      "w-full border-b border-border-hairline px-3 py-2.5 text-left transition-colors hover:bg-subtle cursor-pointer last:border-b-0",
                      !item.read_at && "bg-brand-subtle/40",
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-semibold text-ink">{item.title}</span>
                      {!item.read_at && (
                        <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-brand" />
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-ink-secondary line-clamp-2">{item.body}</p>
                  </button>
                ))
              )}
            </div>
          </DropdownMenuContent>
        </DropdownMenu>

        <Button
          variant="secondary"
          size="sm"
          onClick={() => setAiDrawerOpen(true)}
          aria-label="Open AI Assistant"
          className="h-9 gap-1.5"
        >
          <Sparkles className="h-4 w-4 text-brand" strokeWidth={1.75} />
          <span className="hidden lg:inline">AI Assistant</span>
        </Button>
      </div>
    </header>
  );
}
