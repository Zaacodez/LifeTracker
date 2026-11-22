"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { createCalendarEvent, deleteCalendarEvent } from "@/modules/calendar/actions";
import type { CalendarLayer, ProjectedCalendarItem } from "@/modules/calendar/queries";

const LAYER_META: Array<{ id: CalendarLayer; label: string; dot: string }> = [
  { id: "event", label: "Events", dot: "bg-brand" },
  { id: "task", label: "Tasks", dot: "bg-amber-500" },
  { id: "habit", label: "Habits", dot: "bg-positive" },
  { id: "bill", label: "Bills", dot: "bg-danger" },
  { id: "goal", label: "Goals", dot: "bg-slate-600" },
];

function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y!, (m ?? 1) - 1, (d ?? 1) + days));
  return dt.toISOString().slice(0, 10);
}

function getMonthGridDates(anchorDate: string): string[] {
  const [y, m] = anchorDate.split("-").map(Number);
  const first = new Date(Date.UTC(y!, (m ?? 1) - 1, 1));
  const startDayOfWeek = (first.getUTCDay() + 6) % 7; // Monday = 0
  const start = new Date(Date.UTC(y!, (m ?? 1) - 1, 1 - startDayOfWeek));
  return Array.from({ length: 42 }, (_, idx) => {
    const dt = new Date(start.getTime() + idx * 86_400_000);
    return dt.toISOString().slice(0, 10);
  });
}

function getWeekDates(anchorDate: string): string[] {
  const [y, m, d] = anchorDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y!, (m ?? 1) - 1, d ?? 1));
  const mondayOffset = (dt.getUTCDay() + 6) % 7;
  const start = new Date(dt.getTime() - mondayOffset * 86_400_000);
  return Array.from({ length: 7 }, (_, i) =>
    new Date(start.getTime() + i * 86_400_000).toISOString().slice(0, 10),
  );
}

export function CalendarWorkspace({
  items,
  anchorDate,
  todayDate,
  view,
  initialOpenCreate = false,
}: {
  items: ProjectedCalendarItem[];
  anchorDate: string;
  todayDate: string;
  view: "month" | "week" | "day";
  initialOpenCreate?: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = React.useTransition();
  const [activeLayers, setActiveLayers] = React.useState<Set<CalendarLayer>>(
    () => new Set(["event", "task", "habit", "bill", "goal"]),
  );
  const [createOpen, setCreateOpen] = React.useState(initialOpenCreate);
  const [selectedItem, setSelectedItem] = React.useState<ProjectedCalendarItem | null>(null);

  // Create form state
  const [title, setTitle] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [location, setLocation] = React.useState("");
  const [category, setCategory] = React.useState<"work" | "personal" | "health" | "finance" | "reminder" | "other">("personal");
  const [startLocal, setStartLocal] = React.useState(`${anchorDate}T09:00`);
  const [endLocal, setEndLocal] = React.useState(`${anchorDate}T10:00`);
  const [isAllDay, setIsAllDay] = React.useState(false);
  const [recurrence, setRecurrence] = React.useState<"none" | "daily" | "weekly" | "monthly">("none");
  const [conflictMsg, setConflictMsg] = React.useState<string | null>(null);

  const visibleItems = React.useMemo(
    () => items.filter((item) => activeLayers.has(item.layer)),
    [items, activeLayers],
  );

  const itemsByDate = React.useMemo(() => {
    const map = new Map<string, ProjectedCalendarItem[]>();
    for (const item of visibleItems) {
      const list = map.get(item.localDate) ?? [];
      list.push(item);
      map.set(item.localDate, list);
    }
    return map;
  }, [visibleItems]);

  function navigateCalendar(nextView: "month" | "week" | "day", nextDate: string) {
    router.push(`/calendar?view=${nextView}&date=${nextDate}`);
  }

  function shiftRange(dir: -1 | 1) {
    if (view === "day") navigateCalendar(view, addDays(anchorDate, dir));
    else if (view === "week") navigateCalendar(view, addDays(anchorDate, dir * 7));
    else {
      const [y, m] = anchorDate.split("-").map(Number);
      const target = new Date(Date.UTC(y!, (m ?? 1) - 1 + dir, 1));
      navigateCalendar(view, target.toISOString().slice(0, 10));
    }
  }

  function toggleLayer(layer: CalendarLayer) {
    setActiveLayers((prev) => {
      const next = new Set(prev);
      if (next.has(layer)) next.delete(layer);
      else next.add(layer);
      return next;
    });
  }

  function handleCreateEvent(ignoreConflicts = false) {
    if (!title.trim()) {
      toast.error("Event title is required");
      return;
    }

    startTransition(async () => {
      const startsIso = isAllDay
        ? new Date(`${startLocal.slice(0, 10)}T00:00:00`).toISOString()
        : new Date(startLocal).toISOString();
      const endsIso = isAllDay
        ? new Date(`${startLocal.slice(0, 10)}T23:59:00`).toISOString()
        : new Date(endLocal).toISOString();

      const res = await createCalendarEvent({
        title,
        description,
        location,
        category,
        color: category === "health" ? "#059669" : category === "finance" ? "#D97706" : "#2563EB",
        startsAt: startsIso,
        endsAt: endsIso,
        isAllDay,
        recurrenceRule: recurrence === "none" ? null : { frequency: recurrence, interval: 1 },
        ignoreConflicts,
      });

      if (!res.ok) {
        if (res.error.code === "CONFLICT") {
          setConflictMsg(res.error.message);
          return;
        }
        toast.error(res.error.message);
        return;
      }

      setConflictMsg(null);
      setTitle("");
      setDescription("");
      setLocation("");
      setCreateOpen(false);
      toast.success("Event scheduled");
      router.refresh();
    });
  }

  function handleDeleteEvent(scope: "single" | "series") {
    if (!selectedItem || selectedItem.layer !== "event") return;
    startTransition(async () => {
      const res = await deleteCalendarEvent({
        eventId: selectedItem.sourceId,
        scope,
        originalStartAt: selectedItem.originalStartAt ?? null,
      });
      if (!res.ok) {
        toast.error(res.error.message);
        return;
      }
      setSelectedItem(null);
      toast.success(scope === "single" ? "Occurrence cancelled" : "Event deleted");
      router.refresh();
    });
  }

  const monthDates = getMonthGridDates(anchorDate);
  const weekDates = getWeekDates(anchorDate);
  const activeMonthPrefix = anchorDate.slice(0, 7);

  return (
    <div className="space-y-5">
      {/* Header & Controls */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="icon" onClick={() => shiftRange(-1)} aria-label="Previous period">
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button variant="secondary" size="sm" onClick={() => navigateCalendar(view, todayDate)}>
            Today
          </Button>
          <Button variant="secondary" size="icon" onClick={() => shiftRange(1)} aria-label="Next period">
            <ChevronRight className="h-4 w-4" />
          </Button>
          <h2 className="ml-2 text-lg font-semibold tracking-tight text-ink font-mono">
            {view === "month" ? activeMonthPrefix : anchorDate}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-border-hairline bg-subtle p-1">
            {(["month", "week", "day"] as const).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => navigateCalendar(v, anchorDate)}
                className={cn(
                  "rounded-md px-3 py-1 text-xs font-medium capitalize cursor-pointer transition-colors",
                  view === v ? "bg-surface text-ink shadow-xs" : "text-ink-secondary hover:text-ink",
                )}
              >
                {v}
              </button>
            ))}
          </div>

          <Button size="sm" onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" />
            <span>New Event</span>
          </Button>
        </div>
      </div>

      {/* Layer Filters */}
      <div className="flex flex-wrap items-center gap-2">
        {LAYER_META.map((layer) => {
          const active = activeLayers.has(layer.id);
          return (
            <button
              key={layer.id}
              type="button"
              onClick={() => toggleLayer(layer.id)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors cursor-pointer",
                active
                  ? "border-border-hairline bg-surface text-ink"
                  : "border-transparent bg-subtle text-ink-muted opacity-60",
              )}
            >
              <span className={cn("h-2 w-2 rounded-full", layer.dot)} />
              <span>{layer.label}</span>
            </button>
          );
        })}
      </div>

      {/* Calendar Views */}
      {view === "month" && (
        <Card>
          <CardContent className="p-0 overflow-x-auto">
            <div className="min-w-[700px]">
              <div className="grid grid-cols-7 border-b border-border-hairline bg-subtle/50 text-center text-xs font-semibold text-ink-secondary">
                {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
                  <div key={d} className="py-2">
                    {d}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7 divide-x divide-y divide-border-hairline">
                {monthDates.map((dateStr) => {
                  const dayItems = itemsByDate.get(dateStr) ?? [];
                  const isToday = dateStr === todayDate;
                  const inMonth = dateStr.startsWith(activeMonthPrefix);
                  return (
                    <div
                      key={dateStr}
                      className={cn(
                        "min-h-[108px] p-1.5 transition-colors",
                        !inMonth && "bg-subtle/30 text-ink-muted",
                      )}
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className={cn(
                            "inline-flex h-6 w-6 items-center justify-center rounded-full font-mono text-xs tabular-nums",
                            isToday ? "bg-brand text-white font-semibold" : "text-ink-secondary",
                          )}
                        >
                          {Number(dateStr.slice(8, 10))}
                        </span>
                      </div>
                      <div className="mt-1 space-y-1">
                        {dayItems.slice(0, 3).map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => setSelectedItem(item)}
                            className="flex w-full items-center gap-1 rounded px-1.5 py-0.5 text-left text-[11px] font-medium text-ink hover:bg-subtle truncate cursor-pointer"
                            style={{ borderLeft: `2px solid ${item.color}` }}
                          >
                            <span className="truncate">{item.title}</span>
                          </button>
                        ))}
                        {dayItems.length > 3 && (
                          <button
                            type="button"
                            onClick={() => navigateCalendar("day", dateStr)}
                            className="px-1.5 text-[10px] font-medium text-brand hover:underline cursor-pointer"
                          >
                            +{dayItems.length - 3} more
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {view === "week" && (
        <div className="grid gap-3 md:grid-cols-7">
          {weekDates.map((dateStr) => {
            const dayItems = itemsByDate.get(dateStr) ?? [];
            const isToday = dateStr === todayDate;
            return (
              <Card key={dateStr} className={cn(isToday && "border-brand")}>
                <CardContent className="p-3 space-y-2">
                  <div className="flex items-center justify-between border-b border-border-hairline pb-2">
                    <span className="font-mono text-xs font-semibold text-ink tabular-nums">
                      {dateStr.slice(5)}
                    </span>
                    {isToday && <Badge variant="brand">Today</Badge>}
                  </div>
                  {dayItems.length === 0 ? (
                    <p className="text-[11px] text-ink-muted py-4 text-center">Clear</p>
                  ) : (
                    <div className="space-y-1.5">
                      {dayItems.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setSelectedItem(item)}
                          className="w-full rounded-md border border-border-hairline bg-canvas p-2 text-left text-xs hover:bg-subtle cursor-pointer"
                          style={{ borderLeft: `3px solid ${item.color}` }}
                        >
                          <p className="font-medium text-ink truncate">{item.title}</p>
                          <p className="mt-0.5 text-[10px] text-ink-muted">
                            {item.isAllDay ? "All day" : item.startsAt.slice(11, 16)} · {item.subtitle}
                          </p>
                        </button>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {view === "day" && (
        <Card>
          <CardContent className="p-5">
            <h3 className="text-sm font-semibold text-ink font-mono">
              Schedule for {anchorDate}
            </h3>
            {(itemsByDate.get(anchorDate) ?? []).length === 0 ? (
              <p className="py-10 text-center text-sm text-ink-muted">
                No events, tasks, habits, or deadlines scheduled on this day.
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-border-hairline">
                {(itemsByDate.get(anchorDate) ?? []).map((item) => (
                  <li key={item.id} className="flex items-center justify-between py-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="h-3 w-3 shrink-0 rounded-full"
                        style={{ backgroundColor: item.color }}
                      />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-ink">{item.title}</p>
                        <p className="text-xs text-ink-secondary">
                          {item.isAllDay
                            ? "All day"
                            : `${item.startsAt.slice(11, 16)} – ${item.endsAt.slice(11, 16)}`}{" "}
                          · {item.subtitle}
                        </p>
                      </div>
                    </div>
                    <Button variant="ghost" size="sm" onClick={() => setSelectedItem(item)}>
                      Details
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      )}

      {/* Create Event Modal */}
      <Dialog
        open={createOpen}
        onOpenChange={(open) => {
          setCreateOpen(open);
          if (!open) setConflictMsg(null);
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Schedule Event</DialogTitle>
            <DialogDescription>
              Automatic conflict detection checks timed events and scheduled tasks.
            </DialogDescription>
          </DialogHeader>

          {conflictMsg && (
            <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-200">
              <div className="flex items-center gap-1.5 font-semibold">
                <AlertTriangle className="h-4 w-4 text-warning" />
                <span>Conflict Warning</span>
              </div>
              <p className="mt-1">{conflictMsg}</p>
              <Button
                size="sm"
                variant="secondary"
                className="mt-2 h-7 text-xs"
                onClick={() => handleCreateEvent(true)}
              >
                Schedule Anyway
              </Button>
            </div>
          )}

          <div className="space-y-3">
            <div>
              <Label htmlFor="ev-title">Title</Label>
              <Input
                id="ev-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Deep Work Block"
                className="mt-1.5"
              />
            </div>

            <div className="flex items-center justify-between rounded-md border border-border-hairline px-3 py-2">
              <Label htmlFor="ev-allday">All-day event</Label>
              <Switch id="ev-allday" checked={isAllDay} onCheckedChange={setIsAllDay} />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="ev-start">Start</Label>
                <Input
                  id="ev-start"
                  type={isAllDay ? "date" : "datetime-local"}
                  value={isAllDay ? startLocal.slice(0, 10) : startLocal}
                  onChange={(e) => setStartLocal(e.target.value)}
                  className="mt-1.5"
                />
              </div>
              {!isAllDay && (
                <div>
                  <Label htmlFor="ev-end">End</Label>
                  <Input
                    id="ev-end"
                    type="datetime-local"
                    value={endLocal}
                    onChange={(e) => setEndLocal(e.target.value)}
                    className="mt-1.5"
                  />
                </div>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label>Category</Label>
                <Select value={category} onValueChange={(v) => setCategory(v as typeof category)}>
                  <SelectTrigger className="mt-1.5">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="work">Work</SelectItem>
                    <SelectItem value="personal">Personal</SelectItem>
                    <SelectItem value="health">Health</SelectItem>
                    <SelectItem value="finance">Finance</SelectItem>
                    <SelectItem value="reminder">Reminder</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Repeat</Label>
                <Select value={recurrence} onValueChange={(v) => setRecurrence(v as typeof recurrence)}>
                  <SelectTrigger className="mt-1.5">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Does not repeat</SelectItem>
                    <SelectItem value="daily">Daily</SelectItem>
                    <SelectItem value="weekly">Weekly</SelectItem>
                    <SelectItem value="monthly">Monthly</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div>
              <Label htmlFor="ev-loc">Location (optional)</Label>
              <Input
                id="ev-loc"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Zoom, Home office..."
                className="mt-1.5"
              />
            </div>

            <div>
              <Label htmlFor="ev-desc">Notes</Label>
              <Textarea
                id="ev-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="mt-1.5"
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button disabled={isPending} onClick={() => handleCreateEvent(false)}>
              Save Event
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Item Detail Modal */}
      <Dialog open={Boolean(selectedItem)} onOpenChange={(open) => !open && setSelectedItem(null)}>
        {selectedItem && (
          <DialogContent className="max-w-sm">
            <DialogHeader>
              <DialogTitle>{selectedItem.title}</DialogTitle>
              <DialogDescription>
                {selectedItem.localDate} · {selectedItem.subtitle ?? selectedItem.layer}
              </DialogDescription>
            </DialogHeader>
            <DialogFooter className="gap-2 sm:justify-between">
              {selectedItem.layer === "event" ? (
                <div className="flex gap-2">
                  {selectedItem.isRecurring && (
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={isPending}
                      onClick={() => handleDeleteEvent("single")}
                    >
                      Cancel This Day
                    </Button>
                  )}
                  <Button
                    variant="destructive"
                    size="sm"
                    disabled={isPending}
                    onClick={() => handleDeleteEvent("series")}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Delete</span>
                  </Button>
                </div>
              ) : (
                <Button variant="secondary" size="sm" asChild>
                  <Link href={selectedItem.href}>Open in Module</Link>
                </Button>
              )}
              <Button variant="ghost" size="sm" onClick={() => setSelectedItem(null)}>
                Close
              </Button>
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}
