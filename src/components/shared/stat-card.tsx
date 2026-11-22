import type { LucideIcon } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type StatCardProps = {
  label: string;
  value: string;
  sublabel?: string;
  tone?: "neutral" | "positive" | "warning" | "danger";
  icon?: LucideIcon;
  className?: string;
};

const TONE_CLASSES: Record<NonNullable<StatCardProps["tone"]>, string> = {
  neutral: "text-ink-muted",
  positive: "text-positive",
  warning: "text-warning",
  danger: "text-danger",
};

export function StatCard({
  label,
  value,
  sublabel,
  tone = "neutral",
  icon: Icon,
  className,
}: StatCardProps) {
  return (
    <Card className={cn("p-4", className)}>
      <CardContent className="p-0">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[13px] font-medium text-ink-secondary">{label}</span>
          {Icon && <Icon className="h-4 w-4 text-ink-muted" strokeWidth={1.75} />}
        </div>
        <div className="mt-2 font-mono text-2xl font-semibold tracking-tight text-ink tabular-nums">
          {value}
        </div>
        {sublabel && (
          <p className={cn("mt-1 text-xs font-medium", TONE_CLASSES[tone])}>{sublabel}</p>
        )}
      </CardContent>
    </Card>
  );
}
