"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Circle,
  Plus,
  Target,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/shared/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import {
  createGoalAction,
  createMilestoneAction,
  deleteGoalAction,
  deleteMilestoneAction,
  toggleMilestoneAction,
  updateGoalAction,
} from "@/modules/goals/actions";
import type { GoalWithDetails } from "@/modules/goals/queries";

export function GoalsWorkspace({ goals }: { goals: GoalWithDetails[] }) {
  const router = useRouter();
  const [isPending, startTransition] = React.useTransition();
  const [filter, setFilter] = React.useState<"active" | "short_term" | "long_term" | "completed">(
    "active",
  );
  const [createOpen, setCreateOpen] = React.useState(false);
  const [milestoneDrafts, setMilestoneDrafts] = React.useState<Record<string, string>>({});

  // Create form
  const [title, setTitle] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [horizon, setHorizon] = React.useState<"short_term" | "long_term">("short_term");
  const [category, setCategory] = React.useState<GoalWithDetails["category"]>("personal");
  const [progressMode, setProgressMode] = React.useState<GoalWithDetails["progress_mode"]>("milestones");
  const [targetDate, setTargetDate] = React.useState("");

  const visibleGoals = goals.filter((g) => {
    if (filter === "completed") return g.status === "completed";
    if (filter === "short_term") return g.status === "active" && g.horizon === "short_term";
    if (filter === "long_term") return g.status === "active" && g.horizon === "long_term";
    return g.status === "active" || g.status === "paused";
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-ink">Goals & Life Planning</h2>
          <p className="text-sm text-ink-secondary">
            Align daily tasks, habits, and savings targets directly with short-term and long-term
            objectives.
          </p>
        </div>
        <Button size="sm" onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" />
          <span>New Goal</span>
        </Button>
      </div>

      <Tabs value={filter} onValueChange={(v) => setFilter(v as typeof filter)}>
        <TabsList>
          <TabsTrigger value="active">Active</TabsTrigger>
          <TabsTrigger value="short_term">Short-Term</TabsTrigger>
          <TabsTrigger value="long_term">Long-Term</TabsTrigger>
          <TabsTrigger value="completed">Completed History</TabsTrigger>
        </TabsList>
      </Tabs>

      {visibleGoals.length === 0 ? (
        <EmptyState
          icon={Target}
          title="No goals in this view"
          description="Set a short-term or long-term goal and track progress automatically via milestones, linked tasks, or savings."
          action={
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" />
              <span>Create Goal</span>
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {visibleGoals.map((goal) => (
            <Card key={goal.id}>
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant="default" className="capitalize">
                        {goal.category}
                      </Badge>
                      <Badge variant="outline">
                        {goal.horizon === "short_term" ? "Short-Term" : "Long-Term"}
                      </Badge>
                      <Badge variant="brand" className="capitalize">
                        {goal.progress_mode}-linked
                      </Badge>
                    </div>
                    <CardTitle className="mt-2">{goal.title}</CardTitle>
                    {goal.description && (
                      <CardDescription className="mt-1">{goal.description}</CardDescription>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    {goal.status !== "completed" && (
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={isPending}
                        onClick={() => {
                          startTransition(async () => {
                            await updateGoalAction({ id: goal.id, status: "completed" });
                            toast.success("Goal marked complete");
                            router.refresh();
                          });
                        }}
                        className="h-7 px-2 text-xs text-positive"
                      >
                        Complete
                      </Button>
                    )}
                    <button
                      type="button"
                      aria-label={`Delete goal ${goal.title}`}
                      onClick={() => {
                        startTransition(async () => {
                          await deleteGoalAction(goal.id);
                          toast.success("Goal deleted (linked tasks preserved)");
                          router.refresh();
                        });
                      }}
                      className="rounded p-1 text-ink-muted hover:text-danger cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </CardHeader>

              <CardContent className="space-y-4">
                {/* Progress */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-ink-secondary">
                      {goal.target_date ? `Target: ${goal.target_date}` : "No target date"}
                    </span>
                    <span className="font-mono font-semibold text-ink tabular-nums">
                      {goal.computedProgress}%
                    </span>
                  </div>
                  <Progress
                    value={goal.computedProgress}
                    indicatorClassName={
                      goal.computedProgress >= 100 ? "bg-positive" : "bg-brand"
                    }
                  />
                  {goal.progress_mode === "manual" && (
                    <input
                      type="range"
                      min={0}
                      max={100}
                      defaultValue={goal.manual_progress}
                      aria-label="Adjust manual progress"
                      onMouseUp={(e) => {
                        const val = Number((e.target as HTMLInputElement).value);
                        startTransition(async () => {
                          await updateGoalAction({ id: goal.id, manualProgress: val });
                          router.refresh();
                        });
                      }}
                      className="w-full accent-brand cursor-pointer"
                    />
                  )}
                </div>

                {/* Connected Life Graph Summary */}
                <div className="flex flex-wrap gap-2 text-xs text-ink-secondary font-mono tabular-nums">
                  <span className="rounded bg-subtle px-2 py-0.5">
                    Tasks: {goal.doneTaskCount}/{goal.linkedTaskCount}
                  </span>
                  <span className="rounded bg-subtle px-2 py-0.5">
                    Habits: {goal.linkedHabitCount}
                  </span>
                  <span className="rounded bg-subtle px-2 py-0.5">
                    Savings Links: {goal.linkedSavingsCount}
                  </span>
                </div>

                {/* Milestones */}
                <div className="space-y-1.5 border-t border-border-hairline pt-3">
                  <p className="text-xs font-semibold text-ink-secondary">Milestones</p>
                  {goal.milestones.map((ms) => (
                    <div key={ms.id} className="flex items-center justify-between text-xs py-1">
                      <button
                        type="button"
                        onClick={() => {
                          startTransition(async () => {
                            await toggleMilestoneAction(ms.id, !ms.is_completed);
                            router.refresh();
                          });
                        }}
                        className="flex items-center gap-2 text-left cursor-pointer"
                      >
                        {ms.is_completed ? (
                          <CheckCircle2 className="h-3.5 w-3.5 text-positive shrink-0" />
                        ) : (
                          <Circle className="h-3.5 w-3.5 text-ink-muted shrink-0" />
                        )}
                        <span className={ms.is_completed ? "line-through text-ink-muted" : "text-ink"}>
                          {ms.title}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          startTransition(async () => {
                            await deleteMilestoneAction(ms.id);
                            router.refresh();
                          });
                        }}
                        className="text-ink-muted hover:text-danger cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                  <div className="flex gap-2 pt-1">
                    <Input
                      value={milestoneDrafts[goal.id] ?? ""}
                      onChange={(e) =>
                        setMilestoneDrafts((prev) => ({ ...prev, [goal.id]: e.target.value }))
                      }
                      placeholder="Add milestone..."
                      className="h-8 text-xs"
                    />
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={isPending}
                      onClick={() => {
                        const draft = (milestoneDrafts[goal.id] ?? "").trim();
                        if (!draft) return;
                        startTransition(async () => {
                          const res = await createMilestoneAction({
                            goalId: goal.id,
                            title: draft,
                          });
                          if (!res.ok) toast.error(res.error.message);
                          else {
                            setMilestoneDrafts((prev) => ({ ...prev, [goal.id]: "" }));
                            router.refresh();
                          }
                        });
                      }}
                    >
                      Add
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Create Goal Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Create Life Goal</DialogTitle>
            <DialogDescription>
              Choose how progress should calculate automatically from connected modules.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            <div>
              <Label htmlFor="g-title">Goal Title</Label>
              <Input
                id="g-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Build 6-Month Emergency Fund"
                className="mt-1.5"
              />
            </div>

            <div>
              <Label htmlFor="g-desc">Why It Matters / Description</Label>
              <Textarea
                id="g-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="mt-1.5"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label>Horizon</Label>
                <Select
                  value={horizon}
                  onValueChange={(v) => setHorizon(v as "short_term" | "long_term")}
                >
                  <SelectTrigger className="mt-1.5">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="short_term">Short-Term</SelectItem>
                    <SelectItem value="long_term">Long-Term</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Category</Label>
                <Select
                  value={category}
                  onValueChange={(v) => setCategory(v as GoalWithDetails["category"])}
                >
                  <SelectTrigger className="mt-1.5">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="career">Career</SelectItem>
                    <SelectItem value="finance">Finance</SelectItem>
                    <SelectItem value="health">Health</SelectItem>
                    <SelectItem value="learning">Learning</SelectItem>
                    <SelectItem value="personal">Personal</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label>Progress Source</Label>
                <Select
                  value={progressMode}
                  onValueChange={(v) => setProgressMode(v as GoalWithDetails["progress_mode"])}
                >
                  <SelectTrigger className="mt-1.5">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="milestones">Milestones</SelectItem>
                    <SelectItem value="tasks">Linked Tasks</SelectItem>
                    <SelectItem value="savings">Linked Savings</SelectItem>
                    <SelectItem value="manual">Manual Slider</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="g-date">Target Date (optional)</Label>
                <Input
                  id="g-date"
                  type="date"
                  value={targetDate}
                  onChange={(e) => setTargetDate(e.target.value)}
                  className="mt-1.5"
                />
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={isPending}
              onClick={() => {
                startTransition(async () => {
                  const res = await createGoalAction({
                    title,
                    description,
                    notes: "",
                    horizon,
                    category,
                    progressMode,
                    manualProgress: 0,
                    targetDate: targetDate || null,
                  });
                  if (!res.ok) toast.error(res.error.message);
                  else {
                    setTitle("");
                    setDescription("");
                    setTargetDate("");
                    setCreateOpen(false);
                    toast.success("Goal created");
                    router.refresh();
                  }
                });
              }}
            >
              Create Goal
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
