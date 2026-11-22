import { addCents, parseMoneyToCents } from "@/lib/money";

export type GoalProgressInput = {
  progress_mode: "manual" | "milestones" | "tasks" | "savings";
  manual_progress: number;
  milestones: ReadonlyArray<{ is_completed: boolean }>;
  linkedTasks: ReadonlyArray<{ status: string }>;
  linkedSavings: ReadonlyArray<{ current_amount: string; target_amount: string }>;
};

export function computeGoalProgress(input: GoalProgressInput): number {
  if (input.progress_mode === "manual") {
    return Math.max(0, Math.min(100, Math.round(input.manual_progress)));
  }

  if (input.progress_mode === "milestones") {
    if (input.milestones.length === 0) return 0;
    const completed = input.milestones.filter((m) => m.is_completed).length;
    return Math.round((completed / input.milestones.length) * 100);
  }

  if (input.progress_mode === "tasks") {
    const active = input.linkedTasks.filter((t) => t.status !== "archived");
    if (active.length === 0) return 0;
    const done = active.filter((t) => t.status === "done").length;
    return Math.round((done / active.length) * 100);
  }

  // savings mode — exact integer cents math
  let currentCents = 0;
  let targetCents = 0;
  for (const s of input.linkedSavings) {
    currentCents = addCents(currentCents, parseMoneyToCents(s.current_amount));
    targetCents = addCents(targetCents, parseMoneyToCents(s.target_amount));
  }
  if (targetCents <= 0) return 0;
  return Math.min(100, Math.round((currentCents / targetCents) * 100));
}
